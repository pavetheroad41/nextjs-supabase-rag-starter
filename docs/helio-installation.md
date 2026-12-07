# Helio Monitor installation guide

This is fictional sample data for the demo.

## What's in the box

Each site gets one Helio gateway: a fanless DIN-rail unit with two Ethernet ports, an RS-485 port and a built-in 4G modem. The box also contains a 24 V power supply, a 4G antenna with a 3 m cable and a printed commissioning card with the gateway's serial number and setup QR code.

## Network requirements

The gateway needs outbound HTTPS (TCP port 443) to ingest.helio.example. No inbound ports are needed. If the site has no wired internet, the gateway falls back to 4G automatically; a typical site uses about 300 MB of mobile data per month.

The gateway and the inverters must be on the same subnet for Modbus TCP. Use the second Ethernet port to keep inverter traffic off the customer's office network.

## Connecting inverters

1. Enable Modbus TCP on each inverter and note its IP address and unit ID.
2. Scan the gateway's QR code with the Helio installer app.
3. Choose "Add device", pick the inverter brand and enter the IP address and unit ID.
4. The app reads one register block as a test. A green tick means the inverter is connected.

Up to 64 devices can be connected to one gateway. Larger sites need a second gateway.

## Weather station and meters

Irradiance sensors connect over RS-485 (Modbus RTU, 9600 baud by default). The expected-yield curve depends on irradiance, so a site without a sensor uses satellite irradiance data instead, which is less accurate on cloudy days.

## Commissioning

After all devices are connected, the installer runs the commissioning check in the app. It verifies that every device reports data for 15 minutes in a row and that the site's peak power is within 5% of the design value. Calibration of the expected-yield curve then runs automatically over the next 2 days.
