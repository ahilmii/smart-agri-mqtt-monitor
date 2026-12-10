"""
Akıllı Tarım - Sensör Simülatörü (MQTT Publisher)

Örnek kullanım:
    py simulator.py                              3 sensör, 2 saniyede bir, QoS 1
    py simulator.py --qos 0 --count 100          QoS 0 deneyi, sensör başına 100 ölçüm
    py simulator.py --sensors 50                 yük testi
    py simulator.py --mode duplicate             aynı mesajı tekrar gönderir
    py simulator.py --mode malformed             bozuk JSON gönderir
    py simulator.py --mode silent                bir sensör bağlı kalır ama susar (15 sn kuralı)
    py simulator.py --mode crash                 program aniden ölür (LWT testi)
"""

import argparse
import json
import logging
import os
import random
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

import paho.mqtt.client as mqtt

# --- 1. SENSÖR TİPLERİ -------------------------------------------------------
# ön ek: (sensor_type, birim, normal değer, en düşük, en yüksek, en büyük adım)
SENSOR_TYPES = {
    "temp":     ("temperature",   "C",   24.0,  10.0,   40.0,   0.4),
    "soil":     ("soil_moisture", "%",   45.0,  15.0,   80.0,   0.8),
    "humidity": ("humidity",      "%",   60.0,  30.0,   95.0,   1.0),
    "light":    ("light",         "lux", 800.0, 0.0, 2000.0,  40.0),
}

KEEPALIVE = 10      # broker bu süre (sn) x 1.5 boyunca ses duymazsa sensörü kopmuş sayar
FAULT_EVERY = 5     # duplicate / malformed modlarında kaç turda bir hata üretilecek
FAULT_AFTER = 5     # silent / crash modlarında kaçıncı turdan sonra hata başlayacak

log = logging.getLogger("simulator")


# --- 2. TEK BİR SENSÖR -------------------------------------------------------
class Sensor:
    """Bir sensörü temsil eder. Her sensörün kendi MQTT bağlantısı vardır,
    çünkü MQTT'de bir bağlantıya yalnızca bir LWT tanımlanabilir."""

    def __init__(self, prefix, number, args):
        (self.sensor_type, self.unit, self.base,
         self.low, self.high, self.step) = SENSOR_TYPES[prefix]
        self.sensor_id = f"{prefix}-{number:02d}"
        self.args = args
        self.value = self.base

        topic = f"agri/{args.location}/{self.sensor_id}"
        self.telemetry_topic = f"{topic}/telemetry"
        self.status_topic = f"{topic}/status"

        # Sayaçlar
        self.produced = 0    # üretilen benzersiz ölçüm
        self.delivered = 0   # QoS 1: broker onayladı (PUBACK), QoS 0: ağa yazıldı
        self.lost = 0        # QoS 0'da bağlantı yokken kaybolan
        self.duplicates = 0  # kasıtlı tekrar
        self.malformed = 0   # kasıtlı bozuk mesaj
        self.connects = 0    # başarılı bağlanma sayısı
        self.pending = set() # QoS 1: onay bekleyen mesaj numaraları
        self.acked = set()   # QoS 1: onayı gelen mesaj numaraları

        self.client = mqtt.Client(
            mqtt.CallbackAPIVersion.VERSION2,
            client_id=f"pub-{self.sensor_id}",
        )
        # LWT: bağlantı beklenmedik koparsa broker bizim yerimize OFFLINE yayınlar
        self.client.will_set(self.status_topic, "OFFLINE", qos=1, retain=True)
        # Kopunca 1 sn sonra tekrar dene, süreyi en fazla 5 sn'ye çıkar
        self.client.reconnect_delay_set(min_delay=1, max_delay=5)
        self.client.on_connect = self._on_connect
        self.client.on_disconnect = self._on_disconnect
        self.client.on_publish = self._on_publish

    def start(self):
        self.client.connect_async(self.args.broker, self.args.port, KEEPALIVE)
        self.client.loop_start()  # ağ işlerini arka planda yürütür, kopunca yeniden bağlanır

    def _on_connect(self, client, userdata, flags, reason_code, properties):
        if reason_code.is_failure:
            log.error("[%s] bağlantı reddedildi: %s", self.sensor_id, reason_code)
            return
        self.connects += 1
        client.publish(self.status_topic, "ONLINE", qos=1, retain=True)
        log.info("[%s] %s", self.sensor_id,
                 "BAĞLANDI -> ONLINE" if self.connects == 1 else "YENİDEN BAĞLANDI -> ONLINE")

    def _on_disconnect(self, client, userdata, flags, reason_code, properties):
        if reason_code.is_failure:
            log.warning("[%s] BAĞLANTI KOPTU (%s), tekrar denenecek", self.sensor_id, reason_code)

    def _on_publish(self, client, userdata, mid, reason_code, properties):
        if self.args.qos == 1:
            self.acked.add(mid)   # broker "aldım" dedi (PUBACK)

    def _next_value(self):
        """Önceki değerden küçük bir adım atar ve normal değere hafifçe geri çekilir."""
        change = random.uniform(-self.step, self.step) + 0.05 * (self.base - self.value)
        self.value = min(self.high, max(self.low, self.value + change))
        return round(self.value, 2)

    def build_message(self):
        return {
            "message_id": str(uuid.uuid4()),
            "sensor_id": self.sensor_id,
            "sensor_type": self.sensor_type,
            "location": self.args.location,
            "value": self._next_value(),
            "unit": self.unit,
            "timestamp": datetime.now(timezone.utc)
                         .isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        }

    def send(self):
        """Yeni bir ölçüm üretip gönderir. Tekrar testi için mesajı geri döndürür."""
        message = self.build_message()
        info = self.client.publish(self.telemetry_topic, json.dumps(message), qos=self.args.qos)
        self.produced += 1
        if self.args.qos == 0:
            if info.rc == mqtt.MQTT_ERR_SUCCESS:
                self.delivered += 1
            else:
                self.lost += 1       # QoS 0 bekletilmez: bağlantı yoksa mesaj kaybolur
        else:
            self.pending.add(info.mid)  # QoS 1: bağlantı yoksa kuyrukta bekler
        return message

    def send_duplicate(self, message):
        """Aynı mesajı aynı message_id ile tekrar yollar. Backend bunu elemelidir."""
        self.client.publish(self.telemetry_topic, json.dumps(message), qos=self.args.qos)
        self.duplicates += 1

    def send_malformed(self):
        """Sırayla üç çeşit hatalı mesaj yollar. Backend çökmeden loglamalıdır."""
        missing = self.build_message()
        del missing["message_id"]
        wrong_type = self.build_message()
        wrong_type["value"] = "yirmi"
        options = ['{"sensor_id": "temp-01", "value": ',  # yarım kalmış JSON
                   json.dumps(missing),                    # zorunlu alan eksik
                   json.dumps(wrong_type)]                 # sayı yerine yazı
        self.client.publish(self.telemetry_topic, options[self.malformed % 3], qos=self.args.qos)
        self.malformed += 1

    def update_delivered(self):
        """QoS 1: onayı gelen mesajları bekleyenlerden düşüp sayar."""
        done = self.pending & self.acked
        self.delivered += len(done)
        self.pending -= done
        self.acked -= done

    def stop(self):
        """Normal kapanışta LWT çalışmaz, bu yüzden OFFLINE'ı kendimiz yollarız."""
        if self.client.is_connected():
            info = self.client.publish(self.status_topic, "OFFLINE", qos=1, retain=True)
            try:
                info.wait_for_publish(timeout=2)
            except RuntimeError:
                pass
        self.client.disconnect()
        self.client.loop_stop()


# --- 3. YARDIMCILAR ----------------------------------------------------------
def parse_args():
    p = argparse.ArgumentParser(description="Akıllı Tarım sensör simülatörü")
    p.add_argument("--broker", default="localhost", help="broker adresi")
    p.add_argument("--port", type=int, default=1883, help="broker portu")
    p.add_argument("--sensors", type=int, default=3, help="sensör sayısı")
    p.add_argument("--interval", type=float, default=2.0, help="gönderim aralığı (saniye)")
    p.add_argument("--qos", type=int, choices=[0, 1], default=1, help="QoS seviyesi")
    p.add_argument("--location", "--zone", default="greenhouse-1", help="bölge adı")
    p.add_argument("--light", action="store_true", help="ışık sensörünü de ekle")
    p.add_argument("--count", type=int, default=0, help="sensör başına ölçüm sayısı (0 = sınırsız)")
    p.add_argument("--mode", default="normal",
                   choices=["normal", "duplicate", "malformed", "silent", "crash"],
                   help="test modu")
    args = p.parse_args()
    if args.sensors < 1 or args.interval <= 0 or args.count < 0:
        p.error("--sensors en az 1, --interval 0'dan büyük, --count 0 veya daha büyük olmalı")
    return args


def setup_logging():
    """Logları hem ekrana hem simulator.log dosyasına yazar."""
    log_file = Path(__file__).with_name("simulator.log")
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s  %(message)s",
        datefmt="%H:%M:%S",
        handlers=[logging.StreamHandler(), logging.FileHandler(log_file, encoding="utf-8")],
    )


def create_sensors(args):
    """Tipleri sırayla dağıtır: temp-01, soil-01, humidity-01, temp-02, ..."""
    prefixes = ["temp", "soil", "humidity"] + (["light"] if args.light else [])
    return [Sensor(prefixes[i % len(prefixes)], i // len(prefixes) + 1, args)
            for i in range(args.sensors)]


def print_summary(sensors, args):
    for s in sensors:
        s.update_delivered()
    total = lambda field: sum(getattr(s, field) for s in sensors)
    log.info("========== ÖZET ==========")
    log.info("Mod / QoS            : %s / %d", args.mode, args.qos)
    log.info("Sensör sayısı        : %d", len(sensors))
    log.info("Üretilen ölçüm       : %d", total("produced"))
    log.info("%s: %d", "Broker onayladı      " if args.qos == 1 else "Ağa yazılan          ",
             total("delivered"))
    log.info("Kaybolan (QoS 0)     : %d", total("lost"))
    log.info("Onay bekleyen (QoS 1): %d", sum(len(s.pending) for s in sensors))
    log.info("Kasıtlı tekrar       : %d", total("duplicates"))
    log.info("Kasıtlı bozuk mesaj  : %d", total("malformed"))
    log.info("Yeniden bağlanma     : %d", sum(max(0, s.connects - 1) for s in sensors))


# --- 4. ANA DÖNGÜ ------------------------------------------------------------
def run(sensors, args):
    round_no = 0
    while args.count == 0 or round_no < args.count:
        round_no += 1
        fault_round = round_no % FAULT_EVERY == 0

        if args.mode == "crash" and round_no > FAULT_AFTER:
            log.warning("CRASH: program vedalaşmadan ölüyor, broker OFFLINE yayınlamalı")
            os._exit(1)

        for i, sensor in enumerate(sensors):
            first = i == 0  # hatalar yalnızca ilk sensörde üretilir

            if args.mode == "silent" and first and round_no > FAULT_AFTER:
                if round_no == FAULT_AFTER + 1:
                    log.warning("[%s] SUSTU: bağlı ama veri göndermiyor", sensor.sensor_id)
                continue

            message = sensor.send()
            if len(sensors) <= 10:  # yük testinde ekran dolmasın
                log.info("[%s] %s %s", sensor.sensor_id, message["value"], message["unit"])

            if args.mode == "duplicate" and first and fault_round:
                sensor.send_duplicate(message)
                log.warning("[%s] TEKRAR gönderildi: %s", sensor.sensor_id, message["message_id"])
            if args.mode == "malformed" and first and fault_round:
                sensor.send_malformed()
                log.warning("[%s] BOZUK mesaj gönderildi", sensor.sensor_id)

        for sensor in sensors:
            sensor.update_delivered()
        if len(sensors) > 10:
            log.info("Tur %d: %d sensör, toplam %d ölçüm", round_no, len(sensors),
                     sum(s.produced for s in sensors))
        time.sleep(args.interval)


def main():
    args = parse_args()
    setup_logging()
    sensors = create_sensors(args)
    log.info("Başlıyor: %s:%d | %d sensör | %.1f sn | QoS %d | mod: %s",
             args.broker, args.port, args.sensors, args.interval, args.qos, args.mode)

    for sensor in sensors:
        sensor.start()

    try:
        # Broker'a bağlanmayı bekle; kapalıysa arka planda denemeye devam edilir
        while not all(s.client.is_connected() for s in sensors):
            log.info("Broker bekleniyor: %s:%d", args.broker, args.port)
            time.sleep(1)

        run(sensors, args)
        # QoS 1'de son onayların gelmesi için en fazla 10 saniye bekle
        deadline = time.time() + 10
        while any(s.pending for s in sensors) and time.time() < deadline:
            time.sleep(0.2)
            for s in sensors:
                s.update_delivered()
    except KeyboardInterrupt:
        log.info("Durduruluyor...")
    finally:
        for sensor in sensors:
            sensor.stop()
        print_summary(sensors, args)


if __name__ == "__main__":
    main()
