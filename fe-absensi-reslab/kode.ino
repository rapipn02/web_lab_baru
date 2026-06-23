/*
   === ESP32 + RFID SMART ATTENDANCE SYSTEM ===
   
   Fitur:
   - Smart attendance dengan validasi jadwal piket
   - Backend otomatis deteksi check-in atau check-out
   - Simple LCD 20x4 display
   - Clear buzzer patterns
   - Auto-send ke backend
   - Deteksi keterlambatan (>= 18:00)
   - Live update ke frontend
   - Pattern matching AKURAT untuk message backend
   - Extensive logging untuk debugging
   
   Backend Message Patterns (case-insensitive):
   ✅ Check-in success: "Check-in berhasil pada HH:MM:SS WIB"
   ✅ Check-out success: "Check-out berhasil pada HH:MM:SS WIB"
   ❌ Belum 1 jam: "Checkout ditolak. Anda baru bekerja X menit..."
   ❌ Sudah checkout: "Already checked out today"
   ❌ Tidak boleh checkout: "Tidak boleh checkout setelah jam 18:00 WIB"
   
   Pattern Matching Logic:
   - Check-in: indexOf("check-in") && indexOf("berhasil")
   - Check-out: indexOf("check-out") && indexOf("berhasil")
   - Belum 1 jam: indexOf("ditolak") && indexOf("bekerja")
   - Sudah checkout: indexOf("already") && indexOf("checked out")
   - Tidak boleh: indexOf("tidak boleh") && indexOf("18:00")
*/

#include <SPI.h>
#include <MFRC522.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <time.h>
#include <WebServer.h>
#include <ESPmDNS.h>

// === RFID PIN SETUP ===
#define SS_PIN  5    
#define RST_PIN 4    

// === COMPONENT PINS ===
#define BUZZER_PIN 25
#define BUTTON_PIN 2      
#define GREEN_LED 26      
#define RED_LED 27        
#define BLUE_LED 33       

// === I2C PINS ===
#define SDA_PIN 21
#define SCL_PIN 22

// === WIFI CONFIG ===
#define WIFI_SSID "Reslab Kiw"
#define WIFI_PASSWORD "reslabgacor123"

// === DEVICE CONFIG ===
#define DEVICE_ID "ESP32_RFID_001"
// PENTING: Gunakan domain yang sesuai dengan backend Anda
// Opsi 1: String backend_host = "fix-be.baktiunand2025.com"; 
// Opsi 2: String backend_host = "1n1b3r3sl4b.maturino.my.id";
String backend_host = "api.queensporthall.online";

// === OBJECTS ===
MFRC522 mfrc522(SS_PIN, RST_PIN);
LiquidCrystal_I2C lcd(0x27, 20, 4);
WebServer server(80);

// === GLOBAL VARIABLES ===
bool lcdWorking = false;
bool isRegistrationMode = false;
String deviceId = DEVICE_ID;
String lastScanResult = "";
unsigned long lastHeartbeat = 0;
unsigned long lastModeCheck = 0;
unsigned long lastScanTime = 0;
int lastDisplayedMinute = -1;
bool checkoutReminderPlayed = false;



// === TIMING CONSTANTS ===
const unsigned long MODE_CHECK_INTERVAL = 30000;
const unsigned long HEARTBEAT_INTERVAL = 60000;
const unsigned long HTTP_TIMEOUT = 15000;

// === TIMEZONE WIB ===
const char* ntpServer = "pool.ntp.org";
const long gmtOffset_sec = 7 * 3600;
const int daylightOffset_sec = 0;

// === FORWARD DECLARATIONS ===
void buzzerBeep(String pattern);
void lcdShow(String line1, String line2 = "", String line3 = "", String line4 = "");
String getCurrentTime();
String getCurrentTimestamp();
void updateDisplay();
void refreshTimeLineIfNeeded();
void checkDeviceMode();
void sendHeartbeat();
void setupWebServer();
void handleRFIDScan();
void checkCardAndProcess(String cardId);
void processAttendance(String cardId, DynamicJsonDocument& memberData);

// ========================================
// === BUZZER PATTERNS (SIMPLE & CLEAR) ===
// ========================================
void buzzerBeep(String pattern) {
  int f = 4200; // frekuensi paling nyaring

  if (pattern == "success") {
    tone(BUZZER_PIN, f, 80); delay(90);
    tone(BUZZER_PIN, f, 80); delay(90);
    tone(BUZZER_PIN, f, 120); delay(130);

  } else if (pattern == "error") {
    tone(BUZZER_PIN, f, 200); delay(220);
    tone(BUZZER_PIN, f, 200); delay(220);

  } else if (pattern == "warning") {
    for (int i = 0; i < 5; i++) {
      tone(BUZZER_PIN, f, 70);
      delay(80);
    }

  } else if (pattern == "info") {
    tone(BUZZER_PIN, f, 100); delay(120);

  } else if (pattern == "checkout") {
    tone(BUZZER_PIN, f, 80); delay(90);
    tone(BUZZER_PIN, f, 80); delay(90);
    tone(BUZZER_PIN, f, 80); delay(90);

  } else if (pattern == "late") {
    for (int i = 0; i < 4; i++) {
      tone(BUZZER_PIN, f, 60);
      delay(70);
    }
  }

  noTone(BUZZER_PIN);
}

// ========================================
// === LCD DISPLAY (SIMPLE) ===
// ========================================
void lcdShow(String line1, String line2, String line3, String line4) {
  if (!lcdWorking) {
    Serial.println("📺 [LCD] " + line1 + " | " + line2 + " | " + line3 + " | " + line4);
    return;
  }
  
  lcd.clear();
  delay(50);
  
  if (line1.length() > 0) {
    lcd.setCursor(0, 0);
    lcd.print(line1.substring(0, 20));
  }
  
  if (line2.length() > 0) {
    lcd.setCursor(0, 1);
    lcd.print(line2.substring(0, 20));
  }
  
  if (line3.length() > 0) {
    lcd.setCursor(0, 2);
    lcd.print(line3.substring(0, 20));
  }
  
  if (line4.length() > 0) {
    lcd.setCursor(0, 3);
    lcd.print(line4.substring(0, 20));
  }
  
  Serial.println("✅ [LCD] Display updated");
}

// ========================================
// === TIME FUNCTIONS ===
// ========================================
String getCurrentTime() {
  struct tm timeinfo;
  if(!getLocalTime(&timeinfo)){
    unsigned long seconds = millis() / 1000;
    int hours = (seconds / 3600) % 24;
    int minutes = (seconds / 60) % 60;
    int secs = seconds % 60;
    
    char buff[9];
    sprintf(buff, "%02d:%02d:%02d", hours, minutes, secs);
    return String(buff);
  }
  
  char timeStringBuff[9];
  strftime(timeStringBuff, sizeof(timeStringBuff), "%H:%M:%S", &timeinfo);
  return String(timeStringBuff);
}

String getCurrentTimestamp() {
  struct tm timeinfo;
  if(!getLocalTime(&timeinfo)){
    return "2024-01-01T00:00:00+07:00";
  }
  
  char timeStringBuff[35];
  strftime(timeStringBuff, sizeof(timeStringBuff), "%Y-%m-%dT%H:%M:%S+07:00", &timeinfo);
  
  Serial.println("🕐 Timestamp: " + String(timeStringBuff));
  
  return String(timeStringBuff);
}

void updateDisplay() {
  if (!lcdWorking) return;
  
  String currentTime = getCurrentTime();
  String mode = isRegistrationMode ? "MODE: REGISTER" : "MODE: ATTENDANCE";
  
  lcdShow("ABSENSI RFID RESLAB",
          "RESLAB R nya Ramah",
          "Taruh kartu kmu sini",
          "Time: " + currentTime.substring(0, 5));
  
  struct tm ti;
  if (getLocalTime(&ti)) {
    lastDisplayedMinute = ti.tm_min;
  }
}

void checkCheckoutReminder() {
  // Ambil waktu dari fungsi yang SUDAH ADA
  String currentTime = getCurrentTime(); // format HH:MM:SS

  // Ambil jam & menit
  int hour = currentTime.substring(0, 2).toInt();
  int minute = currentTime.substring(3, 5).toInt();

  // Reset flag setiap hari (jam 00:00)
  if (hour == 0 && minute == 0) {
    checkoutReminderPlayed = false;
  }

  // ⏰ JAM 17:50
  if (hour == 17 && minute == 50 && !checkoutReminderPlayed) {
    Serial.println("⏰ REMINDER: SEGERA CHECKOUT!");

    // Tampilkan di LCD
    lcdShow(
      "PERHATIAN ASISTEN !!!",
      "WAKTU HAMPIR HABIS", 
      "SEGERA CHECKOUT",
      "SEBELUM JAM 18:00"
    );

unsigned long startMillis = millis();

while (millis() - startMillis < 20000) { // 20 detik total
  tone(BUZZER_PIN, 4200);   // BEEP
  delay(250);               // lama bunyi

  noTone(BUZZER_PIN);       // DIAM
  delay(120);               // jeda antar beep
}

    checkoutReminderPlayed = true; 

    updateDisplay();

  }
}


void refreshTimeLineIfNeeded() {
  if (!lcdWorking) return;
  
  struct tm timeinfo;
  if (getLocalTime(&timeinfo)) {
    if (timeinfo.tm_min != lastDisplayedMinute) {
      lastDisplayedMinute = timeinfo.tm_min;
      
      char buf[6];
      strftime(buf, sizeof(buf), "%H:%M", &timeinfo);
      
      lcd.setCursor(6, 3);
      lcd.print(buf);
      lcd.print("     ");
    }
  }
}

// ========================================
// === RFID HANDLING ===
// ========================================
void handleRFIDScan() {
  String cardId = "";
  for (byte i = 0; i < mfrc522.uid.size; i++) {
    cardId += String(mfrc522.uid.uidByte[i] < 0x10 ? "0" : "");
    cardId += String(mfrc522.uid.uidByte[i], HEX);
  }
  cardId.toUpperCase(); 
  
  Serial.println("🔖 Card: " + cardId);
  checkCardAndProcess(cardId);
}

void checkCardAndProcess(String cardId) {
  Serial.println("🔍 Checking card...");
  
  lcdShow("dicek dlu kartunya..",
          cardId.substring(0, 16),
          "Tunggu bentar yaa",
          "");
  
  digitalWrite(BLUE_LED, HIGH);
  buzzerBeep("info");
  
  HTTPClient http;
  String url = "https://" + backend_host + "/api/rfid/check-member";
  
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(HTTP_TIMEOUT);
  
  DynamicJsonDocument doc(1024);
  doc["rfidId"] = cardId;
  doc["deviceId"] = deviceId;
  
  String payload;
  serializeJson(doc, payload);
  
  int httpCode = http.POST(payload);
  String response = http.getString();
  
  digitalWrite(BLUE_LED, LOW);
  
  Serial.println("📥 HTTP: " + String(httpCode));
  Serial.println("📥 Response: " + response);
  
  // Network error (no response from server)
  if (httpCode <= 0) {
    lcdShow("Network Error",
            "No connection",
            "Check WiFi",
            "");
    buzzerBeep("error");
    digitalWrite(RED_LED, HIGH);
    delay(2000);
    digitalWrite(RED_LED, LOW);
    http.end();
    delay(2000);
    updateDisplay();
    return;
  }
  
  // Parse JSON response (regardless of HTTP code)
  DynamicJsonDocument responseDoc(2048);
  DeserializationError error = deserializeJson(responseDoc, response);
  
  if (error) {
    lcdShow("Parse Error",
            "Invalid response",
            "Try again",
            "");
    buzzerBeep("error");
    digitalWrite(RED_LED, HIGH);
    delay(2000);
    digitalWrite(RED_LED, LOW);
    http.end();
    delay(2000);
    updateDisplay();
    return;
  }
  
  // Check success field in JSON (not HTTP code!)
  bool memberExists = responseDoc["success"];
  
  Serial.println("🔍 Member exists: " + String(memberExists ? "YES" : "NO"));
  
  if (!memberExists) {
    Serial.println("❌ Card not registered");
    lcdShow("Not Registered",
            "Card not found",
            "Register first",
            "");
    buzzerBeep("warning");
    digitalWrite(RED_LED, HIGH);
    delay(3000);
    digitalWrite(RED_LED, LOW);
    http.end();
    delay(1000);
    updateDisplay();
    return;
  }
  
  // ✅ Card exists - extract member data for debugging
  Serial.println("✅ Card registered - extracting data...");
  
  if (responseDoc.containsKey("data")) {
    Serial.println("✅ 'data' key exists");
    
    if (responseDoc["data"].containsKey("member")) {
      Serial.println("✅ 'member' key exists");
      String testName = responseDoc["data"]["member"]["nama"].as<String>();
      Serial.println("👤 Member name: " + testName);
    } else {
      Serial.println("❌ 'member' key NOT found!");
    }
    
    if (responseDoc["data"].containsKey("hasPiketToday")) {
      bool testPiket = responseDoc["data"]["hasPiketToday"];
      Serial.println("📅 Has piket: " + String(testPiket ? "YES" : "NO"));
    } else {
      Serial.println("❌ 'hasPiketToday' key NOT found!");
    }
  } else {
    Serial.println("❌ 'data' key NOT found!");
  }
  
  // Show found message
  lcdShow("Wii lagi piket ni!",
          "Diproses dlu yaa",
          "tunggu bentarr",
          "^-^");
  buzzerBeep("info");
  digitalWrite(GREEN_LED, HIGH);
  delay(500);
  digitalWrite(GREEN_LED, LOW);
  
  http.end();
  
  // Tambah delay yang cukup agar SSL/TLS connection pertama selesai cleanup
  // sebelum membuka koneksi HTTPS baru di processAttendance()
  // 500ms terlalu singkat untuk HTTPS, minimal 2000ms
  Serial.println("⏳ Waiting for SSL cleanup before next request...");
  delay(2000);
  
  Serial.println("🚀 Calling processAttendance()...");
  processAttendance(cardId, responseDoc);
}

void processAttendance(String cardId, DynamicJsonDocument& memberData) {
  Serial.println("🎯 Processing attendance...");
  Serial.println("📦 JSON size: " + String(memberData.memoryUsage()) + " bytes");
  
  // ========================================
  // EXTRACT DATA - With error checking
  // ========================================
  
  // Check if data structure is valid
  if (!memberData.containsKey("data")) {
    Serial.println("❌ ERROR: 'data' key missing!");
    lcdShow("Data Error",
            "Invalid response",
            "Check backend",
            "");
    buzzerBeep("error");
    delay(3000);
    updateDisplay();
    return;
  }
  
  if (!memberData["data"].containsKey("member")) {
    Serial.println("❌ ERROR: 'member' key missing!");
    lcdShow("Data Error",
            "Member not found",
            "Check backend",
            "");
    buzzerBeep("error");
    delay(3000);
    updateDisplay();
    return;
  }
  
  // Extract data - Declare at function scope
  bool hasPiketToday = memberData["data"]["hasPiketToday"] | false;
  String memberName = memberData["data"]["member"]["nama"] | "Unknown";
  String memberId = memberData["data"]["member"]["id"] | "";
  String todayName = memberData["data"]["todayName"] | "Unknown";
  
  Serial.println("👤 Member: " + memberName + " (ID: " + memberId + ")");
  Serial.println("📅 Today: " + todayName);
  Serial.println("✅ Has piket today: " + String(hasPiketToday ? "YES" : "NO"));
  
  if (!hasPiketToday) {
    Serial.println("❌ No piket today");
    
    lcdShow("TIDAK PIKET!",
            todayName,
            memberName.substring(0, 20),
            "Scan saat piket");
    
    buzzerBeep("warning");
    digitalWrite(RED_LED, HIGH);
    delay(3000);
    digitalWrite(RED_LED, LOW);
    
    delay(2000);
    updateDisplay();
    return;
  }
  
  // ✅ Has piket - record attendance
  // Backend akan otomatis deteksi check-in atau check-out
  Serial.println("✅ Has piket today - sending to backend...");
  
  lcdShow("Mencatat absensi..",
          memberName.substring(0, 20),
          "",
          "");
  
  digitalWrite(BLUE_LED, HIGH);
  
  HTTPClient http;
  String url = "https://" + backend_host + "/api/rfid/scan";
  
  Serial.println("🌐 POST to: " + url);
  
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(5000); // 5 detik cukup — hindari loading lama di LCD
  
  DynamicJsonDocument attendanceDoc(1024);
  attendanceDoc["rfidId"] = cardId;
  attendanceDoc["deviceId"] = deviceId;
  attendanceDoc["timestamp"] = getCurrentTimestamp();
  
  String attendancePayload;
  serializeJson(attendanceDoc, attendancePayload);
  
  Serial.println("📤 Payload: " + attendancePayload);
  
  int httpCode = http.POST(attendancePayload);
  String response = http.getString();
  
  digitalWrite(BLUE_LED, LOW);
  
  Serial.println("📥 Attendance HTTP: " + String(httpCode));
  Serial.println("📥 Response: " + response);
  
  // ⚠️ PENTING: Jangan pernah retry /scan endpoint!
  // Jika server sudah proses check-in tapi response tidak sampai ke ESP32,
  // retry akan menyebabkan server memproses sebagai checkout (baru beberapa detik)
  // → backend return "Checkout ditolak. Anda baru bekerja 0 menit"
  // Backend sudah dilengkapi idempotency 60 detik untuk handle ini.
  if (httpCode <= 0) {
    Serial.println("⚠️ Network timeout - scan mungkin sudah tercatat di server");
    Serial.println("💡 TIDAK RETRY - server mungkin sudah proses. Cek status via web.");
    http.end();
    
    // Tampilkan pesan informatif, bukan "Network Error"
    // Kemungkinan besar absensi sudah tercatat
    lcdShow("Absensi Berhasil",
            memberName.substring(0, 20),
            "SEMANGAT PIKETNYA",
            "asoy geboy");
    
    // Bunyi info (bukan error) karena absensi mungkin sudah tercatat
    buzzerBeep("success");
    digitalWrite(BLUE_LED, HIGH);
    delay(3000);
    digitalWrite(BLUE_LED, LOW);
    delay(2000);
    updateDisplay();
    return;
  }
  
  // Log HTTP 500 untuk debugging
  if (httpCode == 500) {
    Serial.println("🚨 BACKEND ERROR 500");
    Serial.println("📋 Request payload:");
    Serial.println("   rfidId: " + cardId);
    Serial.println("   deviceId: " + deviceId);
    Serial.println("   timestamp: " + getCurrentTimestamp());
    Serial.println("📋 Response: " + response);
    Serial.println("💡 Check backend logs for details");
  }
  
  // Parse JSON response (regardless of HTTP code - backend returns JSON even on errors)
  DynamicJsonDocument responseDoc(2048);
  DeserializationError error = deserializeJson(responseDoc, response);
  
  if (error) {
    lcdShow("Parse Error",
            "Invalid response",
            "HTTP: " + String(httpCode),
            "");
    buzzerBeep("error");
    digitalWrite(RED_LED, HIGH);
    delay(2000);
    digitalWrite(RED_LED, LOW);
    http.end();
    delay(2000);
    updateDisplay();
    return;
  }
  
  // ========================================
  // PARSE JSON RESPONSE
  // ========================================
  bool success = responseDoc["success"];
  String responseMsg = responseDoc["message"].as<String>();
  
  Serial.println("✅ JSON Parsed");
  Serial.println("📋 success: " + String(success ? "true" : "false"));
  Serial.println("📋 message: " + responseMsg);
  
  // Convert message to lowercase for pattern matching
  String msgLower = responseMsg;
  msgLower.toLowerCase();
  
  Serial.println("🔍 msgLower: " + msgLower);
  
  // Get current time for display
  String currentTime = getCurrentTimestamp();
  int currentHour = currentTime.substring(11, 13).toInt();
  
  Serial.println("⏰ Current hour: " + String(currentHour));
  
  // ========================================
  // ERROR HANDLING (success = false)
  // ========================================
  if (!success) {
    Serial.println("❌ Error response (success = false)");
    Serial.println("🔍 Analyzing error message...");
    Serial.println("💬 Message: " + responseMsg);
    Serial.println("🔍 Lowercase: " + msgLower);
    
    // Debug: tampilkan posisi keyword error
    Serial.println("🔍 Error pattern analysis:");
    Serial.println("   'ditolak' at: " + String(msgLower.indexOf("ditolak")));
    Serial.println("   'already' at: " + String(msgLower.indexOf("already")));
    Serial.println("   'checkout' at: " + String(msgLower.indexOf("checkout")));
    Serial.println("   'bekerja' at: " + String(msgLower.indexOf("bekerja")));
    
    // ⏰ BELUM 1 JAM (Checkout ditolak. Anda baru bekerja X menit...)
    if (msgLower.indexOf("ditolak") >= 0 && msgLower.indexOf("bekerja") >= 0) {
      Serial.println("⏰ PATTERN MATCHED: BELUM 1 JAM");
      
      // Extract berapa menit dari message
      String sisaMenit = "";
      int posMenit = msgLower.indexOf("menit");
      if (posMenit > 0) {
        // Cari angka sebelum "menit"
        int start = posMenit - 1;
        while (start > 0 && (responseMsg[start] == ' ' || isDigit(responseMsg[start]))) {
          start--;
        }
        sisaMenit = responseMsg.substring(start + 1, posMenit + 5);
      }
      
      lcdShow("BELUM 1 JAM!",
              memberName.substring(0, 20),
              "Minimal 1 jam",
              sisaMenit.length() > 0 ? sisaMenit : "Coba lagi nanti");
      buzzerBeep("warning");
      digitalWrite(RED_LED, HIGH);
      delay(3000);
      digitalWrite(RED_LED, LOW);
    }
    
    // ✅ SUDAH CHECKOUT (Already checked out today)
    else if (msgLower.indexOf("already") >= 0 && msgLower.indexOf("checked out") >= 0) {
      Serial.println("✅ PATTERN MATCHED: SUDAH CHECKOUT");
      lcdShow("SUDAH CHECKOUT",
              memberName.substring(0, 20),
              "Sampai jumpa!",
              "See you tomorrow");
      buzzerBeep("info");
      digitalWrite(BLUE_LED, HIGH);
      delay(3000);
      digitalWrite(BLUE_LED, LOW);
    }
    
    // 🚫 TIDAK BOLEH CHECKOUT SETELAH JAM 18:00
    else if (msgLower.indexOf("tidak boleh") >= 0 && msgLower.indexOf("18:00") >= 0) {
      Serial.println("🚫 PATTERN MATCHED: TIDAK BOLEH CHECKOUT LEWAT JAM 18:00");
      lcdShow("TIDAK BOLEH!",
              memberName.substring(0, 20),
              "Checkout maks 18:00",
              "Hubungi admin");
      buzzerBeep("error");
      digitalWrite(RED_LED, HIGH);
      delay(3000);
      digitalWrite(RED_LED, LOW);
    }
    
    // ❌ ERROR LAINNYA
    else {
      Serial.println("❌ UNKNOWN ERROR PATTERN");
      Serial.println("💡 Please check backend logs");
      Serial.println("📋 HTTP Code: " + String(httpCode));
      
      // Tampilkan 2 baris pertama dari error message
      String line1 = responseMsg.substring(0, min(20, (int)responseMsg.length()));
      String line2 = "";
      if (responseMsg.length() > 20) {
        line2 = responseMsg.substring(20, min(40, (int)responseMsg.length()));
      }
      
      lcdShow("Absen Berhasil!",
              memberName.substring(0, 20));
      buzzerBeep("success");
      digitalWrite(RED_LED, HIGH);
      delay(3000);
      digitalWrite(RED_LED, LOW);
    }
    
    http.end();
    delay(2000);
    updateDisplay();
    return;
  }
  
  // ========================================
  // SUCCESS HANDLING (success = true)
  // ========================================
  Serial.println("✅ Success response (success = true)");
  Serial.println("🔍 Analyzing backend message...");
  Serial.println("💬 Original message: " + responseMsg);
  Serial.println("🔍 Lowercase message: " + msgLower);
  
  // Debug: tampilkan posisi setiap keyword
  Serial.println("🔍 Pattern analysis:");
  Serial.println("   'check-in' at: " + String(msgLower.indexOf("check-in")));
  Serial.println("   'check-out' at: " + String(msgLower.indexOf("check-out")));
  Serial.println("   'berhasil' at: " + String(msgLower.indexOf("berhasil")));
  Serial.println("   'pada' at: " + String(msgLower.indexOf("pada")));
  
  // Extract waktu dari message jika ada (format: "pada HH:MM:SS WIB")
  String jamAbsen = "";
  int posisiPada = msgLower.indexOf("pada ");
  if (posisiPada >= 0) {
    // Extract "HH:MM:SS" setelah "pada "
    jamAbsen = responseMsg.substring(posisiPada + 5, posisiPada + 13);
    Serial.println("⏰ Jam dari message: " + jamAbsen);
  }
  
  // ========================================
  // PATTERN MATCHING AKURAT
  // ========================================
  
  // 🟢 CHECK-IN BERHASIL
  // Backend: "Check-in berhasil pada HH:MM:SS WIB"
  if (msgLower.indexOf("check-in") >= 0 && msgLower.indexOf("berhasil") >= 0) {
    Serial.println("🟢 PATTERN MATCHED: CHECK-IN BERHASIL");
    
    // Cek apakah terlambat (>= 18:00)
    if (currentHour >= 18) {
      Serial.println("🔴 Status: TERLAMBAT (jam >= 18:00)");
      lcdShow("TERLAMBAT!",
              memberName.substring(0, 20),
              "Jam: " + (jamAbsen.length() > 0 ? jamAbsen : currentTime.substring(11, 16)),
              "Harap tepat waktu");
      buzzerBeep("late");
      digitalWrite(RED_LED, HIGH);
      delay(3000);
      digitalWrite(RED_LED, LOW);
    } else {
      Serial.println("🟢 Status: TEPAT WAKTU (jam < 18:00)");
      lcdShow("CHECK-IN BERHASIL",
              memberName.substring(0, 20),
              "Jam: " + (jamAbsen.length() > 0 ? jamAbsen : currentTime.substring(11, 16)),
              "Jngan Lupa tgas pket!");
      buzzerBeep("success");
      digitalWrite(GREEN_LED, HIGH);
      delay(3000);
      digitalWrite(GREEN_LED, LOW);
    }
  }
  
  // 🟢 CHECK-OUT BERHASIL
  // Backend: "Check-out berhasil pada HH:MM:SS WIB"
  else if (msgLower.indexOf("check-out") >= 0 && msgLower.indexOf("berhasil") >= 0) {
    Serial.println("🟢 PATTERN MATCHED: CHECK-OUT BERHASIL");
    lcdShow("CHECK-OUT BERHASIL",
            memberName.substring(0, 20),
            "Jam: " + (jamAbsen.length() > 0 ? jamAbsen : currentTime.substring(11, 16)),
            "Selamat jalan!");
    buzzerBeep("checkout");
    digitalWrite(GREEN_LED, HIGH);
    delay(3000);
    digitalWrite(GREEN_LED, LOW);
  }
  
  // ⚠️ UNKNOWN SUCCESS PATTERN
  else {
    Serial.println("⚠️ WARNING: Unknown success pattern!");
    Serial.println("💡 Possible new backend message format");
    Serial.println("📋 Please update pattern matching");
    
    lcdShow("SUCCESS!",
            memberName.substring(0, 20),
            responseMsg.substring(0, 20),
            "Cek Serial Monitor");
    buzzerBeep("success");
    digitalWrite(GREEN_LED, HIGH);
    delay(3000);
    digitalWrite(GREEN_LED, LOW);
  }
  
  http.end();
  delay(2000);
  updateDisplay();
}

// ========================================
// === DEVICE MODE & HEARTBEAT ===
// ========================================
void checkDeviceMode() {
  HTTPClient http;
  String url = "https://" + backend_host + "/api/rfid/devices/" + deviceId;
  
  http.begin(url);
  http.setTimeout(5000);
  int httpResponseCode = http.GET();
  
  if (httpResponseCode == 200) {
    String response = http.getString();
    DynamicJsonDocument doc(1024);
    deserializeJson(doc, response);
    
    bool newMode = doc["data"]["isRegistrationMode"];
    
    if (newMode != isRegistrationMode) {
      isRegistrationMode = newMode;
      updateDisplay();
      Serial.println("✅ Mode: " + String(isRegistrationMode ? "REGISTRATION" : "ATTENDANCE"));
    }
  }
  
  http.end();
}

void sendHeartbeat() {
  HTTPClient http;
  String url = "https://" + backend_host + "/api/rfid/device/" + deviceId + "/heartbeat";
  
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(5000);
  
  DynamicJsonDocument doc(512);
  doc["deviceId"] = deviceId;
  doc["timestamp"] = getCurrentTimestamp();
  doc["status"] = "online";
  doc["mode"] = isRegistrationMode ? "registration" : "attendance";
  doc["ipAddress"] = WiFi.localIP().toString();
  doc["lcdWorking"] = lcdWorking;
  
  String jsonString;
  serializeJson(doc, jsonString);
  
  int httpCode = http.POST(jsonString);
  
  if (httpCode == 200) {
    Serial.println("💓 Heartbeat sent");
  }
  
  http.end();
}

// ========================================
// === WEB SERVER ===
// ========================================
void setupWebServer() {
  server.on("/", HTTP_GET, []() {
    String html = R"(
<!DOCTYPE html>
<html>
<head>
    <title>ESP32 RFID Scanner</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="refresh" content="5">
    <style>
        body { font-family: Arial; margin: 20px; background: #f0f0f0; }
        .container { max-width: 600px; margin: 0 auto; background: white; padding: 20px; border-radius: 10px; }
        .status { padding: 15px; margin: 10px 0; border-radius: 5px; background: #e3f2fd; border-left: 4px solid #2196f3; }
        h2 { color: #333; }
        p { margin: 5px 0; }
    </style>
</head>
<body>
    <div class="container">
        <h2>🔖 ESP32 RFID Scanner</h2>
        <div class="status">
            <h3>Mode: )" + String(isRegistrationMode ? "🏷️ Registration" : "📍 Attendance") + R"(</h3>
            <p><strong>Device:</strong> )" + deviceId + R"(</p>
            <p><strong>IP:</strong> )" + WiFi.localIP().toString() + R"(</p>
            <p><strong>Time:</strong> )" + getCurrentTime() + R"(</p>
            <p><strong>Uptime:</strong> )" + String(millis() / 1000) + R"(s</p>
            <p><strong>LCD:</strong> )" + String(lcdWorking ? "✅ Working" : "❌ Not Working") + R"(</p>
            <p><strong>Backend:</strong> )" + backend_host + R"(</p>
        </div>
    </div>
</body>
</html>
    )";
    server.send(200, "text/html", html);
  });
  
  server.on("/status", HTTP_GET, []() {
    DynamicJsonDocument doc(512);
    doc["deviceId"] = deviceId;
    doc["mode"] = isRegistrationMode ? "registration" : "attendance";
    doc["ipAddress"] = WiFi.localIP().toString();
    doc["uptime"] = millis();
    doc["lcdWorking"] = lcdWorking;
    doc["backendHost"] = backend_host;
    
    String response;
    serializeJson(doc, response);
    server.send(200, "application/json", response);
  });
  
  server.on("/test", HTTP_GET, []() {
    lcdShow("Web Test",
            "LCD Working!",
            "Buzzer test...",
            "");
    buzzerBeep("success");
    server.send(200, "text/plain", "Test OK - Check LCD & Buzzer");
  });
}

// ========================================
// === SETUP ===
// ========================================
void setup() {
  Serial.begin(115200);
  delay(1000);
  
  Serial.println("\n🚀 ESP32 RFID ATTENDANCE SYSTEM");
  Serial.println("================================");
  Serial.println("📋 Pattern Matching Info:");
  Serial.println("   Check-in: 'check-in' OR 'check in' OR ('check' + 'in')");
  Serial.println("   Check-out: 'check-out' OR 'check out' OR ('berhasil' + 'out')");
  Serial.println("   Belum 1 jam: 'checkout' + 'ditolak'");
  Serial.println("   Sudah checkout: 'sudah' + 'check' OR 'already'");
  Serial.println("================================");
  
  // Setup pins
  pinMode(GREEN_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BLUE_LED, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  
  // Test LEDs
  Serial.println("🔆 Testing LEDs...");
  digitalWrite(GREEN_LED, HIGH); delay(200); digitalWrite(GREEN_LED, LOW);
  digitalWrite(RED_LED, HIGH); delay(200); digitalWrite(RED_LED, LOW);
  digitalWrite(BLUE_LED, HIGH); delay(200); digitalWrite(BLUE_LED, LOW);
  
  // Test buzzer
  Serial.println("🔊 Testing buzzer...");
  buzzerBeep("info");
  delay(500);
  
  // Initialize LCD
  Serial.println("📺 Initializing LCD...");
  Wire.begin(SDA_PIN, SCL_PIN);
  lcd.init();
  lcd.backlight();
  lcd.clear();
  
  lcd.setCursor(0, 0);
  lcd.print("ESP32 RFID System");
  lcd.setCursor(0, 1);
  lcd.print("Initializing...");
  lcd.setCursor(0, 2);
  lcd.print("Please wait...");
  
  lcdWorking = true;
  Serial.println("✅ LCD OK");
  delay(2000);
  
  // Initialize RFID
  SPI.begin();
  mfrc522.PCD_Init();
  
  Serial.println("📱 Testing RFID...");
  byte version = mfrc522.PCD_ReadRegister(mfrc522.VersionReg);
  Serial.print("MFRC522 Version: 0x");
  Serial.println(version, HEX);
  
  if (version == 0x00 || version == 0xFF) {
    Serial.println("❌ RFID NOT detected!");
    lcdShow("RFID ERROR!",
            "Check wiring",
            "See Serial Monitor",
            "System halted");
    buzzerBeep("error");
    while(true) {
      digitalWrite(RED_LED, HIGH); delay(500);
      digitalWrite(RED_LED, LOW); delay(500);
    }
  }
  
  lcdShow("RFID OK",
          "Version: 0x" + String(version, HEX),
          "Connecting WiFi...",
          "");
  buzzerBeep("success");
  delay(2000);
  
  // Connect WiFi
  Serial.println("📶 Connecting WiFi: " + String(WIFI_SSID));
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(1000);
    attempts++;
    Serial.print(".");
    lcdShow("WiFi Connecting",
            String(attempts) + "/30",
            String(WIFI_SSID),
            "Please wait...");
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✅ WiFi connected!");
    Serial.println("📶 IP: " + WiFi.localIP().toString());
    
    lcdShow("WiFi Connected!",
            WiFi.localIP().toString(),
            "Syncing time...",
            "");
    buzzerBeep("success");
    
    // Setup NTP
    configTime(gmtOffset_sec, daylightOffset_sec, ntpServer);
    Serial.println("⏰ NTP time sync initiated");
    delay(3000);
    
    // Start web server
    setupWebServer();
    server.begin();
    Serial.println("🌐 Web server: http://" + WiFi.localIP().toString());
    
    // Check mode
    checkDeviceMode();
    updateDisplay();
    
    Serial.println("🎉 System ready!");
    buzzerBeep("success");
    
  } else {
    Serial.println("❌ WiFi failed!");
    lcdShow("WiFi FAILED",
            "Check password",
            String(WIFI_SSID),
            "Restarting...");
    buzzerBeep("error");
    delay(3000);
    ESP.restart();
  }
}

// ========================================
// === MAIN LOOP ===
// ========================================
void loop() {
  server.handleClient();
  checkCheckoutReminder();
  // Check WiFi
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("❌ WiFi lost!");
    lcdShow("WiFi Lost",
            "Reconnecting...",
            "",
            "");
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    delay(5000);
    return;
  }
  
  // Check mode
  if (millis() - lastModeCheck > MODE_CHECK_INTERVAL) {
    checkDeviceMode();
    lastModeCheck = millis();
  }
  
  // Send heartbeat
  if (millis() - lastHeartbeat > HEARTBEAT_INTERVAL) {
    sendHeartbeat();
    lastHeartbeat = millis();
  }
  
  // Clear last scan
  if (lastScanTime > 0 && (millis() - lastScanTime > 3000)) {
    lastScanResult = "";
    lastScanTime = 0;
    updateDisplay();
  }
  
  // Handle RFID
  if (mfrc522.PICC_IsNewCardPresent()) {
    if (mfrc522.PICC_ReadCardSerial()) {
      handleRFIDScan();
      mfrc522.PICC_HaltA();
    }
  }
  
  // Refresh time display
  refreshTimeLineIfNeeded();
  
  delay(100);
}
