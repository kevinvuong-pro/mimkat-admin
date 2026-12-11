'use client';

import { useState } from 'react';
import { MapPin } from 'lucide-react';

import {
  Dialog,
  DialogTitle,
  DialogHeader,
  DialogContent,
  DialogDescription,
} from '@/components/ui/dialog';
import { Session } from '@/types/session';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/providers/i18n-provider';

function getOpenStreetMapEmbedUrl(latitude: number, longitude: number) {
  const delta = 0.01;
  const minLon = Math.max(-180, longitude - delta);
  const maxLon = Math.min(180, longitude + delta);
  const minLat = Math.max(-90, latitude - delta);
  const maxLat = Math.min(90, latitude + delta);
  const params = new URLSearchParams({
    layer: 'mapnik',
    marker: `${latitude},${longitude}`,
    bbox: `${minLon},${minLat},${maxLon},${maxLat}`,
  });

  return `https://www.openstreetmap.org/export/embed.html?${params.toString()}`;
}

export function SessionLocationMap({ session }: { session: Session }) {
  const { t } = useI18n();

  const [isOpen, setIsOpen] = useState(false);

  const { latitude, longitude } = session;
  const hasCoordinates =
    latitude !== null &&
    longitude !== null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;

  if (!hasCoordinates) {
    return <span className="text-muted-foreground">{t.sessions.unknownLocation}</span>;
  }

  const embedUrl = getOpenStreetMapEmbedUrl(latitude, longitude);
  const location = session.location || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

  return (
    <>
      <Button
        type="button"
        variant="link"
        onClick={() => setIsOpen(true)}
        className="h-auto gap-1 p-0 text-left text-xs break-words whitespace-normal has-[>svg]:px-0 sm:text-sm"
      >
        <MapPin className="size-3.5 shrink-0" />
        {location}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="text-primary size-4 shrink-0" />
              {location}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">{`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`}</DialogDescription>
          </DialogHeader>
          <iframe
            loading="lazy"
            src={embedUrl}
            referrerPolicy="no-referrer"
            className="h-[min(60vh,480px)] w-full rounded-lg border"
            title={t.sessions.mapTitle.replace('{location}', location)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
