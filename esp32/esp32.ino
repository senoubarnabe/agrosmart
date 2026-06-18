#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

// ========================================================
// 1. VOS PINS ET COMPOSANTS (D'après votre code de test)
// ========================================================
#define PIN_DHT22      4
#define PIN_SOL_AOUT   34
#define PIN_LDR        35
#define PIN_RELAIS     27

#define RELAIS_ON      HIGH
#define RELAIS_OFF     LOW

#define DHT_TYPE DHT22
DHT dht(PIN_DHT22, DHT_TYPE);

// ========================================================
// 2. CONFIGURATION RÉSEAU (À MODIFIER AVEC VOS INFOS)
// ========================================================
const char* ssid = "VOTRE_NOM_DE_WIFI";
const char* password = "VOTRE_MOT_DE_PASSE_WIFI";

// ========================================================
// 3. CONFIGURATION AGROSMART (MQTT)
// ========================================================
const char* mqtt_server = "broker.hivemq.com";
const int mqtt_port = 1883;

const String parcelle_id = "1"; // L'ID de votre parcelle dans la base de données
String topic_capteurs = "agrosmart/sensors/" + parcelle_id;
String topic_pompe = "agrosmart/pompes/" + parcelle_id;

WiFiClient espClient;
PubSubClient client(espClient);

unsigned long lastMsg = 0;
const long INTERVALLE_ENVOI = 10000; // Envoi des données toutes les 10 secondes (10000 ms)

// ========================================================
// SETUP
// ========================================================
void setup() {
  Serial.begin(115200);
  delay(500);

  // Initialisation des capteurs
  dht.begin();
  pinMode(PIN_RELAIS, OUTPUT);
  digitalWrite(PIN_RELAIS, RELAIS_OFF);

  Serial.println("====================================");
  Serial.println(" AGROSMART - DÉMARRAGE DU SYSTÈME ");
  Serial.println("====================================");

  // Connexion Wi-Fi
  setup_wifi();

  // Configuration MQTT
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback); // Fonction appelée quand le téléphone envoie un ordre
}

void setup_wifi() {
  delay(10);
  Serial.println();
  Serial.print("Connexion au Wi-Fi : ");
  Serial.println(ssid);

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("");
  Serial.println("Wi-Fi connecté !");
  Serial.print("Adresse IP : ");
  Serial.println(WiFi.localIP());
}

// ========================================================
// RÉCEPTION D'UN ORDRE DEPUIS L'APPLICATION MOBILE
// ========================================================
void callback(char* topic, byte* payload, unsigned int length) {
  String messageTemp;
  for (int i = 0; i < length; i++) {
    messageTemp += (char)payload[i];
  }
  
  Serial.print("Ordre reçu du serveur sur [");
  Serial.print(topic);
  Serial.print("] : ");
  Serial.println(messageTemp);

  // Si c'est un message pour notre pompe
  if (String(topic) == topic_pompe) {
    if(messageTemp.indexOf("demarrer_pompe") != -1) {
      Serial.println("=> ACTION : ALLUMAGE DE LA POMPE !");
      digitalWrite(PIN_RELAIS, RELAIS_ON);
    } 
    else if(messageTemp.indexOf("arreter_pompe") != -1) {
      Serial.println("=> ACTION : EXTINCTION DE LA POMPE !");
      digitalWrite(PIN_RELAIS, RELAIS_OFF);
    }
  }
}

// ========================================================
// RECONNEXION AU SERVEUR EN CAS DE COUPURE
// ========================================================
void reconnect() {
  while (!client.connected()) {
    Serial.print("Connexion au serveur AgroSmart (MQTT)... ");
    String clientId = "ESP32-AgroSmart-" + String(random(0, 1000));
    
    if (client.connect(clientId.c_str())) {
      Serial.println("Connecté !");
      // On s'abonne pour écouter les ordres de la pompe
      client.subscribe(topic_pompe.c_str());
    } else {
      Serial.print("Échec, rc=");
      Serial.print(client.state());
      Serial.println(" (Nouvelle tentative dans 5 secondes)");
      delay(5000);
    }
  }
}

// ========================================================
// BOUCLE PRINCIPALE
// ========================================================
void loop() {
  // Maintenir la connexion active
  if (!client.connected()) {
    reconnect();
  }
  client.loop();

  // Envoi régulier des données capteurs
  unsigned long now = millis();
  if (now - lastMsg > INTERVALLE_ENVOI) { 
    lastMsg = now;

    // 1. Lecture du DHT22
    float temperature = dht.readTemperature();
    float humidite_air = dht.readHumidity();

    // 2. Lecture du sol
    int valSol = analogRead(PIN_SOL_AOUT);
    int pourcentage_sol = map(valSol, 4095, 0, 0, 100);
    pourcentage_sol = constrain(pourcentage_sol, 0, 100);

    // 3. Lecture de la lumière
    int valLdr = analogRead(PIN_LDR);
    int pourcentage_lumiere = map(valLdr, 0, 4095, 0, 100);
    pourcentage_lumiere = constrain(pourcentage_lumiere, 0, 100);

    // Si le DHT bug, on met des valeurs par défaut pour ne pas crasher le serveur
    if (isnan(temperature) || isnan(humidite_air)) {
      Serial.println("Avertissement : Échec de lecture du DHT22.");
      temperature = 0;
      humidite_air = 0;
    }

    // 4. Construction du message JSON pour le serveur
    String jsonPayload = "{";
    jsonPayload += "\"humidite\":" + String(pourcentage_sol) + ",";
    jsonPayload += "\"temperature\":" + String(temperature, 1) + ",";
    // Si vous avez un anémomètre un jour, remplacez le 0 par sa valeur. Pour l'instant on envoie 0.
    jsonPayload += "\"vent\":" + String(0) + ","; 
    jsonPayload += "\"luminosite\":" + String(pourcentage_lumiere);
    jsonPayload += "}";

    // 5. Envoi
    Serial.print("Envoi des mesures : ");
    Serial.println(jsonPayload);
    client.publish(topic_capteurs.c_str(), jsonPayload.c_str());
  }
}
