# Publisher Test Results

Date: 10 December 2026
Setup: simulator, Mosquitto, PostgreSQL and backend on a single Windows machine. Sensors publish every 2 seconds.

## 1. Fault tests (3 sensors, QoS 1)

| Test | Command | Result |
| :--- | :--- | :--- |
| Duplicate messages | `py publisher/simulator.py --mode duplicate --count 20` | 60 readings accepted, 4 of 4 duplicates dropped |
| Malformed messages | `py publisher/simulator.py --mode malformed --count 20` | 60 readings accepted, 4 of 4 malformed messages rejected, backend kept running |
| Silent sensor | `py publisher/simulator.py --mode silent` | `temp-01` stayed connected but was marked OFFLINE by the 15 s timeout; the other sensors stayed ONLINE |
| Publisher crash | `py publisher/simulator.py --mode crash` | All 3 sensors marked OFFLINE through LWT in about 1 s |

## 2. Load test (QoS 1)

Command: `py publisher/simulator.py --sensors 50 --count 20`

| Sensors | Sent | Received | Lost | Average latency |
| ---: | ---: | ---: | ---: | ---: |
| 3 | 228 | 228 | 0 | about 40 ms |
| 50 | 1000 | 1000 | 0 | 717 ms |

The 3-sensor row is the running total of the normal, duplicate and malformed runs.

Every sensor publishes at the same moment and the backend processes messages one at a time, so messages wait in a queue. The higher latency comes mainly from this queue, not from the network.

## 3. QoS 0 vs QoS 1

Method: stop the backend, publish 60 readings, start the backend again and count how many arrive. The broker keeps running throughout.

Command: `py publisher/simulator.py --qos 0 --count 20` (then repeat with `--qos 1`)

| QoS | Sent | Received | Lost |
| ---: | ---: | ---: | ---: |
| 0 | 60 | 0 | 60 |
| 1 | 60 | 60 | 0 |

The backend uses a persistent session, so Mosquitto queues QoS 1 messages while it is offline. QoS 0 messages are not queued and are lost.

The QoS 1 readings showed an average latency of about 51 s. This is the time they waited for the backend to start, not network delay.

## 4. Issue found

With more than about 10 queued messages, the backend stopped processing on startup and logged `Topic abonelik hatası (agri/#): Timed out waiting for a response from the server`.

Likely cause: `connectComplete` in `MqttSubscriberService` calls the blocking `subscribe()` on the MQTT callback thread. Moving that call to a separate thread solved the problem locally. The QoS 1 result above was measured with this fix; it is not part of this pull request.
