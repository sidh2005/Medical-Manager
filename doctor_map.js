// doctor_map.js
const GOOGLE_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

// ─── Search term logic ────────────────────────────────────────────────────────

function getSearchTerm(type, urgency) {
  if (urgency === 'emergency') return 'emergency department hospital';

  const map = {
    doctor: {
      routine: 'general practitioner GP clinic',
      soon:    'general practitioner GP clinic',
      urgent:  'orthopaedic surgeon',
    },
    physio:    'physiotherapist',
    imaging:   'medical imaging radiology',
    emergency: 'emergency department hospital',
    rest:      null
  };

  const entry = map[type];
  if (!entry) return null;
  return typeof entry === 'string' ? entry : (entry[urgency] ?? 'general practitioner GP clinic');
}

// Priority order — doctor beats physio beats imaging beats rest
const TYPE_PRIORITY = ['emergency', 'doctor', 'physio', 'imaging', 'rest'];

// ─── Core search ──────────────────────────────────────────────────────────────

export async function findNearbyDoctors(specialtyTerm, userLat, userLng, radiusMeters = 5000) {
  const response = await fetch(
    'https://places.googleapis.com/v1/places:searchText',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': VITE_GOOGLE_API_KEY,
        'X-Goog-FieldMask': [
          'places.displayName',
          'places.formattedAddress',
          'places.rating',
          'places.currentOpeningHours',
          'places.internationalPhoneNumber',
          'places.location',
          'places.googleMapsUri'
        ].join(',')
      },
      body: JSON.stringify({
        textQuery: specialtyTerm,
        locationBias: {
          circle: {
            center: { latitude: userLat, longitude: userLng },
            radius: radiusMeters
          }
        },
        maxResultCount: 5
      })
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    console.error('Places API error detail:', JSON.stringify(err, null, 2));
    throw new Error(`Places API error: ${response.status}`);
  }

  const data = await response.json();
  return data.places ?? [];
}

// ─── Format helper ────────────────────────────────────────────────────────────

function formatPlaces(places, type) {
  return places.map(place => ({
    name:    place.displayName?.text ?? 'Unknown',
    address: place.formattedAddress  ?? 'No address',
    phone:   place.internationalPhoneNumber ?? 'No phone listed',
    rating:  place.rating   ?? 'No rating',
    openNow: place.currentOpeningHours?.openNow ?? null,
    mapsUrl: place.googleMapsUri ?? null,
    type
  }));
}

// ─── Glue function — takes Gemini result directly ─────────────────────────────

export async function findDoctorsFromAssessment(geminiResult, userLat, userLng) {
  const { urgency, nextSteps } = geminiResult;

  // Emergency overrides everything
  if (urgency === 'emergency') {
    const searchTerm = 'emergency department hospital';
    console.log(`\nSearching for "${searchTerm}" near you...`);
    const places = await findNearbyDoctors(searchTerm, userLat, userLng);
    return formatPlaces(places, 'emergency');
  }

  // Sort steps by priority, filter out non-actionable ones (rest, unknown)
  const actionableSteps = nextSteps
    .filter(step => getSearchTerm(step.type, urgency) !== null)
    .sort((a, b) => TYPE_PRIORITY.indexOf(a.type) - TYPE_PRIORITY.indexOf(b.type));

  if (actionableSteps.length === 0) return [];

  const topStep = actionableSteps[0];
  const searchTerm = getSearchTerm(topStep.type, urgency);

  console.log(`\nSearching for "${searchTerm}" near you...`);
  const places = await findNearbyDoctors(searchTerm, userLat, userLng);
  return formatPlaces(places, topStep.type);
}