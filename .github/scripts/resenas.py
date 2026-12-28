"""Descarga la calificación y las reseñas de Auge desde la API de Google Places (New)
y las guarda en assets/data/resenas.json. La clave viene del secreto GOOGLE_PLACES_KEY."""
import json, os, sys, urllib.request, urllib.parse

KEY = os.environ.get("GOOGLE_PLACES_KEY", "").strip()
OUT = "assets/data/resenas.json"
QUERY = "Auge restaurante Mirador Turístico de Carmen Alto Cayma Arequipa"

if not KEY:
    print("Falta el secreto GOOGLE_PLACES_KEY; no se actualiza nada."); sys.exit(0)

def call(url, body=None, mask=""):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None,
        headers={"Content-Type": "application/json", "X-Goog-Api-Key": KEY, "X-Goog-FieldMask": mask})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

prev = {}
if os.path.exists(OUT):
    with open(OUT, encoding="utf-8") as f: prev = json.load(f)

place_id = prev.get("placeId")
if not place_id:
    res = call("https://places.googleapis.com/v1/places:searchText",
               {"textQuery": QUERY, "languageCode": "es", "regionCode": "PE"},
               "places.id,places.displayName,places.formattedAddress")
    places = res.get("places", [])
    if not places: print("No se encontró el lugar."); sys.exit(1)
    place_id = places[0]["id"]
    print("Lugar:", places[0]["displayName"]["text"], "-", places[0].get("formattedAddress"))

d = call(f"https://places.googleapis.com/v1/places/{place_id}?languageCode=es&regionCode=PE",
         mask="rating,userRatingCount,googleMapsUri,reviews")

reviews = []
for r in d.get("reviews", []):
    text = (r.get("text") or r.get("originalText") or {}).get("text", "").strip()
    if not text or r.get("rating", 0) < 4: continue
    a = r.get("authorAttribution", {})
    reviews.append({"autor": a.get("displayName", "Cliente de Google"), "perfil": a.get("uri", ""),
                    "estrellas": r.get("rating", 5), "texto": text,
                    "cuando": r.get("relativePublishTimeDescription", "")})

data = {"placeId": place_id, "rating": d.get("rating"), "total": d.get("userRatingCount"),
        "mapa": d.get("googleMapsUri", ""), "resenas": reviews[:5]}
with open(OUT, "w", encoding="utf-8") as f: json.dump(data, f, ensure_ascii=False, indent=1)
print(f"OK: {data['rating']} ★, {data['total']} opiniones, {len(data['resenas'])} reseñas guardadas.")
