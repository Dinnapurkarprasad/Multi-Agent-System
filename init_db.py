"""Create the tables in Neon. Run once: python init_db.py

ponytail: create_all, not Alembic — fine while the schema is new and empty.
Switch to `alembic init migrations` the first time you need to change a column
without dropping data.
"""

from db import Base, engine
import models  # noqa: F401  — registers User and Report on Base.metadata

if __name__ == "__main__":
    Base.metadata.create_all(engine)
    print("created:", ", ".join(sorted(Base.metadata.tables)))
