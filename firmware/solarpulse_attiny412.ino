// SolarPulse Node firmware for ATtiny412.
// Target core: megaTinyCore. No external Arduino library is required beyond Wire.
// The design is published as source for review and fabrication preparation; it has
// not been bench validated by the author.

#include <Arduino.h>
#include <Wire.h>
#include <avr/sleep.h>
#include <avr/interrupt.h>

static const uint8_t PIN_LED = PIN_PA3;
static const uint8_t PIN_CAP_SENSE = PIN_PA7;
static const float ADC_VREF_V = 3.3f;
static const float DIVIDER_RATIO = 2.2f / 3.7f;
static const float VCAP_CAUTION = 4.20f;
static const float VCAP_GUARD = 3.55f;
static const float VCAP_LOW = 3.00f;
static const float VCAP_RESERVE = 2.60f;
static const float VCAP_CRITICAL = 2.35f;

volatile uint32_t rtcSeconds = 0;

ISR(RTC_PIT_vect) {
  RTC.PITINTFLAGS = RTC_PI_bm;
  rtcSeconds++;
}

static void pitStart() {
  cli();
  while (RTC.STATUS > 0) {}
  RTC.CLKSEL = RTC_CLKSEL_INT32K_gc;
  RTC.PITINTCTRL = RTC_PI_bm;
  RTC.PITCTRLA = RTC_PERIOD_CYC32768_gc | RTC_PITEN_bm;
  sei();
}

static void sleepOneSecond() {
  set_sleep_mode(SLEEP_MODE_PWR_DOWN);
  sleep_enable();
  sei();
  sleep_cpu();
  sleep_disable();
}

static uint16_t readCapSenseRaw() {
  ADC0.MUXPOS = ADC_MUXPOS_AIN7_gc;
  ADC0.CTRLA = ADC_ENABLE_bm | ADC_RESSEL_10BIT_gc;
  ADC0.CTRLC = ADC_REFSEL_VDDREF_gc | ADC_PRESC_DIV16_gc | ADC_SAMPCAP_bm;
  ADC0.SAMPCTRL = 31;
  ADC0.COMMAND = ADC_STCONV_bm;
  while (!(ADC0.INTFLAGS & ADC_RESRDY_bm)) {}
  uint16_t value = ADC0.RES;
  ADC0.INTFLAGS = ADC_RESRDY_bm;
  ADC0.CTRLA = 0;
  return value;
}

static float readCapVoltage() {
  uint32_t sum = 0;
  for (uint8_t i = 0; i < 4; i++) {
    sum += readCapSenseRaw();
  }
  float ratio = (sum / 4.0f) / 1023.0f;
  return (ratio * ADC_VREF_V) / DIVIDER_RATIO;
}

static uint16_t adaptiveSleepSeconds(float vcap) {
  if (vcap < VCAP_CRITICAL) return 600;
  if (vcap < VCAP_RESERVE) return 360;
  if (vcap < VCAP_LOW) return 240;
  if (vcap < VCAP_GUARD) return 150;
  if (vcap < VCAP_CAUTION) return 45;
  return 18;
}

static uint8_t adaptiveLedMilliseconds(float vcap) {
  if (vcap < VCAP_LOW) return 0;
  if (vcap < VCAP_GUARD) return 10;
  if (vcap < VCAP_CAUTION) return 30;
  return 110;
}

static uint8_t sensirionCrc(const uint8_t *data, uint8_t length) {
  uint8_t crc = 0xFF;
  for (uint8_t i = 0; i < length; i++) {
    crc ^= data[i];
    for (uint8_t bit = 0; bit < 8; bit++) {
      crc = (crc & 0x80) ? ((crc << 1) ^ 0x31) : (crc << 1);
    }
  }
  return crc;
}

static bool readSht40(float *temperatureC, float *relativeHumidity) {
  Wire.beginTransmission(0x44);
  Wire.write(0xFD);
  if (Wire.endTransmission() != 0) return false;
  delay(10);
  if (Wire.requestFrom(0x44, 6) != 6) return false;
  uint8_t data[6];
  for (uint8_t i = 0; i < 6; i++) data[i] = Wire.read();
  if (sensirionCrc(data, 2) != data[2]) return false;
  if (sensirionCrc(data + 3, 2) != data[5]) return false;
  uint16_t rawT = ((uint16_t)data[0] << 8) | data[1];
  uint16_t rawRh = ((uint16_t)data[3] << 8) | data[4];
  *temperatureC = -45.0f + 175.0f * ((float)rawT / 65535.0f);
  *relativeHumidity = -6.0f + 125.0f * ((float)rawRh / 65535.0f);
  return true;
}

static void pulseLed(uint8_t milliseconds) {
  if (milliseconds == 0) return;
  digitalWrite(PIN_LED, HIGH);
  delay(milliseconds);
  digitalWrite(PIN_LED, LOW);
}

void setup() {
  pinMode(PIN_LED, OUTPUT);
  digitalWrite(PIN_LED, LOW);
  pinMode(PIN_CAP_SENSE, INPUT);
  PORTA.PIN7CTRL = (PORTA.PIN7CTRL & ~PORT_ISC_gm) | PORT_ISC_INPUT_DISABLE_gc;
  Wire.begin();
  Wire.setClock(100000);
  pitStart();
}

void loop() {
  float vcap = readCapVoltage();
  uint16_t interval = adaptiveSleepSeconds(vcap);
  uint8_t ledMs = adaptiveLedMilliseconds(vcap);

  float temperatureC = 0.0f;
  float relativeHumidity = 0.0f;
  bool sampleOk = readSht40(&temperatureC, &relativeHumidity);

  // The production payload is deliberately tiny: one pulse means a live sample,
  // two short pulses mean the sensor read failed, and no pulse below 2.85 V.
  if (sampleOk) {
    pulseLed(ledMs);
  } else if (ledMs > 0) {
    pulseLed(12);
    delay(35);
    pulseLed(12);
  }

  uint32_t started = rtcSeconds;
  while ((uint32_t)(rtcSeconds - started) < interval) {
    sleepOneSecond();
  }
}
