# 11. Station readings and devices

Field stations send readings to one endpoint. The same code path handles every sender.

## Message

`POST /api/readings` with a JSON body:

```json
{
  "message": {
    "deviceId": "ST-HAT-01",
    "seq": 1042,
    "observedAt": "2026-12-11T05:45:00Z",
    "readings": [
      { "variable": "water_level", "value": 0.42, "unit": "m" },
      { "variable": "salinity", "value": 18.5, "unit": "PSU" }
    ]
  },
  "signature": "base64 Ed25519 signature"
}
```

The station signs the canonical JSON of `message`: keys sorted, no spaces, finite numbers (`packages/core/src/canonical.ts`). Each station has its own Ed25519 key pair. Only the public key (SPKI DER, base64) is registered; the private key stays on the station. `seq` increases by at least one with every message.

## Variables

| Variable            | Unit | Plausible range | Largest believable step within an hour |
| ------------------- | ---- | --------------- | -------------------------------------- |
| `water_level`       | m    | -3 to 8         | 1.5                                    |
| `salinity`          | PSU  | 0 to 45         | 6                                      |
| `water_temperature` | degC | 5 to 42         | 4                                      |
| `air_temperature`   | degC | 0 to 48         | 8                                      |

These limits are operating settings for coastal stations, not scientific factors. They are set in `packages/core/src/readings.ts` and can be changed there.

## Checks, in order

Refused messages are never stored as readings. They are counted by reason and, for the reasons marked critical, raise a critical alert on the station.

| Reason            | HTTP | Critical alert |
| ----------------- | ---- | -------------- |
| malformed         | 400  | no             |
| unknown_device    | 401  | no             |
| bad_signature     | 401  | yes            |
| retired_device    | 403  | no             |
| duplicate         | 409  | yes            |
| replayed_sequence | 409  | yes            |
| out_of_order      | 409  | no             |
| future_timestamp  | 422  | no             |
| backdated         | 422  | yes            |
| unknown_variable  | 422  | no             |
| wrong_unit        | 422  | no             |
| out_of_range      | 422  | no             |

A message more than 5 minutes ahead of the server clock is in the future. One older than 7 days is backdated; stations may buffer up to that long while offline.

Accepted messages get `202` with the flags raised. Then:

1. Calibration. The calibration in force at the time of the reading is applied as `value x scale + offset`. A reading with no calibration on record, or with an expired one, is kept raw and flagged.
2. Anomalies. A value outside the plausible range, a step larger than the limit since a reading less than an hour before, or the same value 24 times in a row is flagged.
3. Every flag opens a warning alert. Critical alerts on a plot's stations stop its units from passing validation until an auditor or administrator closes them with a note.

Statuses are kept apart: integrity (refused or stored), anomaly (none or flagged) and verification (unverified, verified, disputed, set by an auditor after a site visit).

## Feed stations

Until stations are installed, a feeder sends prepared messages through the same intake. It keeps its own key per feed station and signs each message, so the intake cannot treat them differently. The values follow two tidal constituents, seasons and a day cycle with noise. Feed stations and everything that rests on them are stored with `origin = 'simulated'`. That field is never sent to a public page or endpoint.

- Scheduled run: `/api/cron/feed`, once a day on Vercel (the Hobby plan allows one run a day), with `CRON_SECRET` set. It plans a day ahead and sends everything due.
- Command line: `npm run feed -w @carbon-iq/db -- https://<host>/api/readings` sends due messages over HTTP.

When real stations are installed, the administrator clears feed stations from the workspace, or runs `npm run purge:simulated -w @carbon-iq/db -- --confirm`. That removes feed stations with their readings, alerts and feed, and the whole sandbox ledger. The main ledger and the audit log are kept, and the run is recorded in the audit log.

## Registering a real station

In the administrator workspace: station id, label, site, plot, variables and the public key. Then record a calibration per variable with the reference instrument, certificate, date done and valid-until date. Keys can be made with OpenSSL:

```sh
openssl genpkey -algorithm ed25519 -out station.pem
openssl pkey -in station.pem -pubout -outform DER | base64
```
