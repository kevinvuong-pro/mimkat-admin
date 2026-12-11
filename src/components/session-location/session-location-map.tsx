'use client';

import { useState } from 'react';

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
    return <span>{t.sessions.unknownLocation}</span>;
  }

  const embedUrl = getOpenStreetMapEmbedUrl(latitude, longitude);
  const location = session.location || `${latitude}, ${longitude}`;

  return (
    <>
      <Button
        type="button"
        variant="link"
        onClick={() => setIsOpen(true)}
        className="h-auto p-0 text-left break-words whitespace-normal"
      >
        {location}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{location}</DialogTitle>
            <DialogDescription>{`${latitude}, ${longitude}`}</DialogDescription>
          </DialogHeader>
          <iframe
            loading="lazy"
            src={embedUrl}
            referrerPolicy="no-referrer"
            className="h-[min(60vh,480px)] w-full rounded-md border"
            title={t.sessions.mapTitle.replace('{location}', location)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
