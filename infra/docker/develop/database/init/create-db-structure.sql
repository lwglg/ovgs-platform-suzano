-- Creates all service-specific databases on first startup
-- Each microservice has its own database for strict isolation

\c postgres;

CREATE DATABASE customers_db;
CREATE DATABASE transportation_db;
CREATE DATABASE items_db;
CREATE DATABASE orders_db;
CREATE DATABASE audit_db;

GRANT ALL PRIVILEGES ON DATABASE customers_db       TO shipping;
GRANT ALL PRIVILEGES ON DATABASE transportation_db  TO shipping;
GRANT ALL PRIVILEGES ON DATABASE items_db           TO shipping;
GRANT ALL PRIVILEGES ON DATABASE orders_db          TO shipping;
GRANT ALL PRIVILEGES ON DATABASE audit_db           TO shipping;
