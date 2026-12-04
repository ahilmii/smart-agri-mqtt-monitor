# Smart Agriculture IoT Sensor Monitoring System (Project 12)

This project implements a publisher-subscriber **Smart Agriculture** monitoring system over the MQTT protocol, along with controlled network experiments, for the **Computer Networks** course.

## 1. Architecture & Tech Stack

* **MQTT Broker:** Eclipse Mosquitto 2.0 (Docker — Port `1883`)
* **Database:** PostgreSQL 16 (Docker — Port `5432`)
* **Publisher (Sensors):** Python 3 + `paho-mqtt` (`publisher/`)
* **Subscriber & REST/SSE API:** Java (Spring Boot) (`backend/`)
* **Web Dashboard:** React (Vite) + Server-Sent Events (`frontend/`)
* **Network Tests & Evidence:** Wireshark, Clumsy / `tc netem` (`experiments/`)

## 2. Quick Setup (Infrastructure)

After cloning the repository, you can start both the Mosquitto broker and the PostgreSQL database with a single command:

```bash
# 1. Clone the repository
git clone <repo-url>
cd smart-agri-mqtt-monitor

# 2. (Optional) Customize environment variables
cp .env.example .env

# 3. Start the Broker and Database
docker compose up -d

# 4. Verify container statuses
docker compose ps
```

> **Note:** If you do not create a `.env` file, the system automatically starts with default credentials (`smart_agri` / `agri_user` / `agri_pass`). To reset the database after modifying `init.sql`, run `docker compose down -v && docker compose up -d`.

### Infrastructure Verification (Smoke Test)

```bash
# Check PostgreSQL tables and initial sensor records
docker exec -it agri-postgres psql -U agri_user -d smart_agri -c "\dt" -c "SELECT * FROM sensors;"

# Subscribe to Mosquitto (Terminal 1)
docker exec -it agri-mosquitto mosquitto_sub -h localhost -t "agri/#" -v

# Publish a test message (Terminal 2)
docker exec -it agri-mosquitto mosquitto_pub -h localhost -t "agri/greenhouse-1/temp-01/telemetry" -m '{"sensor_id":"temp-01","value":23.5}'
```

## 3. Shared Technical Contract (Topic & JSON)

All developers (Publisher, Backend, Frontend) must strictly adhere to the following standards.

### 3.1 Topic Tree

* **Telemetry Data:** `agri/{location}/{sensor_id}/telemetry`
  * Examples:
    * `agri/greenhouse-1/temp-01/telemetry`
    * `agri/greenhouse-1/soil-01/telemetry`
    * `agri/greenhouse-1/humidity-01/telemetry`
* **Sensor Status (LWT — Last Will and Testament):** `agri/{location}/{sensor_id}/status`
  * Values: `ONLINE` or `OFFLINE` (`retain=true`)
* **Subscriber Subscription Filter:** `agri/#`

### 3.2 Standard Telemetry JSON Format

```json
{
  "message_id": "550e8400-e29b-41d4-a716-446655440000",
  "sensor_id": "temp-01",
  "sensor_type": "temperature",
  "location": "greenhouse-1",
  "value": 24.6,
  "unit": "C",
  "timestamp": "2026-12-04T14:30:00Z"
}
```

### 3.3 Initial Sensors (`init.sql`)

| `sensor_id` | `sensor_type` | `location` | `unit` |
| :--- | :--- | :--- | :--- |
| `temp-01` | `temperature` | `greenhouse-1` | `C` |
| `soil-01` | `soil_moisture` | `greenhouse-1` | `%` |
| `humidity-01` | `humidity` | `greenhouse-1` | `%` |

## 4. Directory Structure

```text
smart-agri-mqtt-monitor/
├── docker-compose.yml       # Mosquitto + PostgreSQL service definitions
├── .env.example             # Environment variable template
├── infra/                   # Broker configuration and PostgreSQL init.sql
├── publisher/               # Python sensor simulators, load & fault generator
├── backend/                 # Java Spring Boot subscriber, REST API, and SSE
├── frontend/                # React (Vite) live monitoring dashboard
└── experiments/             # Wireshark PCAP captures, measurement tables, and test logs
```

## 5. Git Workflow

* Do not commit directly to the `main` branch.
* Each developer should create a dedicated branch for their module:
  * `feat/publisher`
  * `feat/spring-boot-core`
  * `feat/spring-boot-api`
  * `feat/frontend`
* Open a **Pull Request (PR)** to `main` once development is complete.