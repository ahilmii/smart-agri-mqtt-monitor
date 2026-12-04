-- 1. Sensör envanteri ve anlık bağlantı durumu (ONLINE / OFFLINE)
CREATE TABLE IF NOT EXISTS sensors (
    sensor_id       VARCHAR(64) PRIMARY KEY,
    sensor_type     VARCHAR(32) NOT NULL,       -- temperature, soil_moisture, humidity
    location        VARCHAR(64) NOT NULL,       -- greenhouse-1, field-a vb.
    unit            VARCHAR(16) NOT NULL,       -- C, %, ppm
    status          VARCHAR(16) NOT NULL DEFAULT 'OFFLINE',
    last_seen_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tarihsel ölçümler + QoS 1 duplicate koruması
CREATE TABLE IF NOT EXISTS sensor_readings (
    id              BIGSERIAL PRIMARY KEY,
    message_id      UUID NOT NULL,              -- Publisher tarafından üretilen benzersiz ID
    sensor_id       VARCHAR(64) NOT NULL REFERENCES sensors(sensor_id) ON DELETE CASCADE,
    value           DOUBLE PRECISION NOT NULL,
    unit            VARCHAR(16) NOT NULL,
    qos             SMALLINT NOT NULL,          -- 0 veya 1 (QoS karşılaştırma analizi için)
    published_at    TIMESTAMPTZ NOT NULL,       -- Sensörün ürettiği zaman
    received_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(), -- Subscriber'ın kaydettiği zaman
    CONSTRAINT uq_sensor_message UNIQUE (sensor_id, message_id)
);

-- 3. Ağ olayları logu (Duplicate tespiti, kopmalar ve hatalı paketler)
CREATE TABLE IF NOT EXISTS network_events (
    id              BIGSERIAL PRIMARY KEY,
    sensor_id       VARCHAR(64),
    event_type      VARCHAR(32) NOT NULL,       -- DUPLICATE_DROPPED, SENSOR_OFFLINE, SENSOR_ONLINE, MALFORMED_PAYLOAD
    details         TEXT,
    occurred_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_readings_sensor_time
    ON sensor_readings (sensor_id, published_at DESC);

-- Başlangıç sensör kayıtları (Akıllı Tarım — Sera 1)
INSERT INTO sensors (sensor_id, sensor_type, location, unit, status) VALUES
    ('temp-01',     'temperature',   'greenhouse-1', 'C', 'OFFLINE'),
    ('soil-01',     'soil_moisture', 'greenhouse-1', '%', 'OFFLINE'),
    ('humidity-01', 'humidity',      'greenhouse-1', '%', 'OFFLINE')
ON CONFLICT (sensor_id) DO NOTHING;