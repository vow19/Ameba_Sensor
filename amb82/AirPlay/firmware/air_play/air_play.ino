// 預設採用課堂接線。腳位編號對應 AMB82-MINI 板上絲印。
constexpr int TRIG_PIN = 2;  // PF_7
constexpr int ECHO_PIN = 1;  // PF_6，5 V Echo 必須先降壓
constexpr unsigned long SAMPLE_INTERVAL_MS = 75;
constexpr unsigned long ECHO_TIMEOUT_US = 30000;
constexpr unsigned long PUBLISH_OFFSET_MS = ECHO_TIMEOUT_US / 1000 + 2;
constexpr float MIN_VALID_CM = 2.0f;
constexpr float MAX_VALID_CM = 400.0f;
constexpr float NEW_SAMPLE_WEIGHT = 0.65f;

unsigned long lastSampleMs = 0;
float filteredCm = 0.0f;
bool hasFilteredSample = false;

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  digitalWrite(TRIG_PIN, LOW);
  pinMode(ECHO_PIN, INPUT);
}

float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  const unsigned long duration = pulseIn(ECHO_PIN, HIGH, ECHO_TIMEOUT_US);
  return duration * 0.0343f / 2.0f;
}

void loop() {
  const unsigned long sinceLastSample = millis() - lastSampleMs;
  if (sinceLastSample < SAMPLE_INTERVAL_MS) {
    delay(SAMPLE_INTERVAL_MS - sinceLastSample);
  }
  lastSampleMs = millis();

  const float distanceCm = readDistanceCm();
  // 讓有回波與逾時的結果維持相同的輸出節奏。
  const unsigned long measurementMs = millis() - lastSampleMs;
  if (measurementMs < PUBLISH_OFFSET_MS) {
    delay(PUBLISH_OFFSET_MS - measurementMs);
  }
  if (distanceCm < MIN_VALID_CM || distanceCm > MAX_VALID_CM) {
    hasFilteredSample = false;
    Serial.println("Out of range / no echo");
    return;
  }

  if (hasFilteredSample) {
    filteredCm += (distanceCm - filteredCm) * NEW_SAMPLE_WEIGHT;
  } else {
    filteredCm = distanceCm;
    hasFilteredSample = true;
  }
  Serial.print("Distance: ");
  Serial.print(filteredCm, 1);
  Serial.println(" cm");
}
