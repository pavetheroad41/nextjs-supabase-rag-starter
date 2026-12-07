# Helio Monitor FAQ

Helio Monitor is a fictional solar-plant monitoring product used as sample data for this demo.

## What does Helio Monitor do?

Helio Monitor collects readings from inverters, weather stations and meters every 60 seconds. It shows live output per string, flags underperforming panels and sends alerts when production drops more than 15% below the expected curve for current irradiance.

## Which inverters are supported?

Helio Monitor supports SMA, Fronius, Huawei and SolarEdge inverters over Modbus TCP. Other brands work through the generic Modbus template, which needs a register map from the manufacturer.

## How long is data kept?

Raw 60-second readings are kept for 90 days. Hourly aggregates are kept for 10 years. You can export any range as CSV from the Reports page.

## How are alerts sent?

Alerts go to email by default. Slack and Microsoft Teams webhooks can be added under Settings → Notifications. Each alert can be acknowledged once; repeated alerts for the same device are grouped for 6 hours.

## What happens if the site loses internet?

The on-site gateway buffers up to 14 days of readings and uploads them automatically when the connection returns. No data is lost during outages shorter than 14 days.
