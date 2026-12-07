# Helio Monitor alerts reference

This is fictional sample data for the demo.

## Alert types

- **Underperformance:** production is more than 15% below the expected curve for current irradiance for 30 minutes in a row.
- **Device offline:** an inverter, meter or sensor sends no data for 10 minutes.
- **Gateway offline:** the gateway hasn't connected for 15 minutes. Readings are buffered on site, so this alert is about visibility, not data loss.
- **Inverter fault:** the inverter reports an error code. The alert includes the manufacturer's code and its description where Helio knows it.
- **String imbalance:** one string's current is more than 20% below the average of the other strings on the same inverter for 1 hour.

## Severity levels

Inverter faults and gateway outages are critical. Underperformance and string imbalance are warnings. Device-offline alerts are critical if the device is an inverter and warnings for meters and sensors.

## Quiet hours and grouping

Alerts are not raised between sunset and sunrise, except gateway-offline alerts. Repeated alerts for the same device are grouped for 6 hours, so a flapping inverter sends one notification, not dozens.

## Escalation

On Pro and Enterprise plans, a critical alert that nobody acknowledges within 1 hour is sent again to a second contact list. Enterprise customers can also route critical alerts to PagerDuty or Opsgenie.

## Changing thresholds

Admins can change the underperformance threshold per site, between 5% and 40%, under Site → Alert rules. Lower thresholds catch problems sooner but send more false alarms on partly cloudy days.
