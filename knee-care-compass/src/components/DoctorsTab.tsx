import { Phone, MapPin, ExternalLink } from "lucide-react";

interface Place {
  name: string;
  address: string;
  phone: string;
  rating: string | number;
  openNow: boolean | null;
  mapsUrl: string | null;
  type: string;
}

interface DoctorsTabProps {
  places: Place[];
}

export function DoctorsTab({ places }: DoctorsTabProps) {
  if (places.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-6 text-center">
        No nearby doctors found. Try a different location.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {places.map((place, i) => (
        <div
          key={i}
          className="border border-border rounded-lg p-6 shadow-clinical bg-card transition-clinical hover:border-primary/30"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-3">
            <h3 className="text-sm font-medium text-card-foreground leading-tight">
              {place.name}
            </h3>
            <span className="text-xs font-mono-data text-muted-foreground shrink-0">
              ★ {place.rating}
            </span>
          </div>

          {/* Body */}
          <div className="space-y-2 mb-4">
            <p className="text-xs text-muted-foreground flex items-start gap-1.5">
              <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
              {place.address}
            </p>
            <a
              href={`tel:${place.phone}`}
              className="text-xs text-primary flex items-center gap-1.5 font-mono-data transition-clinical hover:opacity-70"
            >
              <Phone className="w-3 h-3 shrink-0" />
              {place.phone}
            </a>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-border">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  place.openNow === true
                    ? "bg-green-500"
                    : place.openNow === false
                    ? "bg-destructive"
                    : "bg-muted-foreground"
                }`}
              />
              <span className="text-xs text-muted-foreground">
                {place.openNow === true ? "Open Now" : place.openNow === false ? "Closed" : "Unknown"}
              </span>
            </div>
            {place.mapsUrl && (
              <a
                href={place.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-muted-foreground flex items-center gap-1 transition-clinical hover:text-primary"
              >
                View on Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
