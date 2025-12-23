import os
from sqlalchemy import create_engine, text

# Hardcode credentials to verify what we think is correct, or load from env
HOST = "localhost"
PORT = "5432"
DB = "pemba_traffic"
USER = "postgres"
# We'll try to read the password from the .env file ourselves to be sure
password = None
with open(".env", "r") as f:
    for line in f:
        if line.startswith("POSTGRES_PASSWORD="):
            password = line.strip().split("=")[1]
            break

print(f"Testing connection to {USER}@{HOST}:{PORT}/{DB} with password length {len(password) if password else 0}")

url = f"postgresql+psycopg2://{USER}:{password}@{HOST}:{PORT}/{DB}"
engine = create_engine(url)

try:
    with engine.connect() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))
        conn.commit()
        print("PostGIS extension enabled successfully!")
        result = conn.execute(text("SELECT PostGIS_Version()"))
        print("PostGIS Version:", result.scalar())
except Exception as e:
    print("Failed to enable PostGIS:", e)
