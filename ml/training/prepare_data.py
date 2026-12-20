"""NOAA ISD mandatory fixed-width record, station 421810."""
import csv
import gzip
import math
from datetime import datetime, timedelta
from pathlib import Path
from urllib.request import urlopen

from app.features import FEATURES

SOURCE = "https://www.ncei.noaa.gov/pub/data/noaa/{year}/421810-99999-{year}.gz"


def parse(line):
    if len(line) < 99 or any(line[i] not in "0145" for i in (69, 84, 92, 98)):
        return
    time = datetime.strptime(line[15:27], "%Y%m%d%H%M") + timedelta(hours=5, minutes=30)
    wind = int(line[65:69])
    visibility = int(line[78:84])
    temp = int(line[87:92]) / 10
    dew = int(line[93:98]) / 10
    if not (0 <= wind < 9999 and 0 <= visibility < 999999 and -90 <= dew <= temp <= 60):
        return
    rh = 100 * math.exp(17.625 * (dew/(243.04+dew) - temp/(243.04+temp)))
    return time.isoformat(), temp, dew, rh, wind * 0.36, time.hour, time.month, int(visibility < 200)


def main():
    Path("data").mkdir(exist_ok=True)
    rows = {}
    for year in (2022, 2023, 2024):
        path = Path(f"data/{year}.gz")
        if not path.exists():
            with urlopen(SOURCE.format(year=year), timeout=90) as response:
                raw = response.read()
            gzip.decompress(raw)
            path.write_bytes(raw)
        with gzip.open(path, "rt", encoding="ascii") as stream:
            for line in stream:
                try:
                    row = parse(line)
                except ValueError:
                    continue
                if row and row[0] < "2025":
                    rows.setdefault(row[0], row)
    with open("data/severe.csv", "w", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(["localTime", *FEATURES, "target"])
        writer.writerows(sorted(rows.values()))
    print(len(rows), "unique observations")


if __name__ == "__main__":
    main()

