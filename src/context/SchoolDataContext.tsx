import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_SCHOOL_DATA } from '../data/verifiedDefaults';
import { schoolRepository } from '../services/repository';
import type {
  AcademicProgramme,
  Announcement,
  DisclosureDocument,
  Facility,
  GalleryImage,
  PrincipalMessage,
  SchoolDatabaseSnapshot,
  SchoolEvent,
  SchoolSettings,
} from '../types/school';

interface SchoolDataContextValue {
  data: SchoolDatabaseSnapshot;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  saveSettings: (next: SchoolSettings) => Promise<void>;
  savePrincipal: (next: PrincipalMessage) => Promise<void>;
  saveProgramme: (prog: AcademicProgramme) => Promise<void>;
  saveFacility: (fac: Facility) => Promise<void>;
  saveAnnouncement: (item: Announcement) => Promise<void>;
  removeAnnouncement: (id: string) => Promise<void>;
  saveEvent: (item: SchoolEvent) => Promise<void>;
  removeEvent: (id: string) => Promise<void>;
  saveGalleryImage: (item: GalleryImage) => Promise<void>;
  removeGalleryImage: (id: string) => Promise<void>;
  saveDisclosure: (doc: DisclosureDocument) => Promise<void>;
}

const SchoolDataContext = createContext<SchoolDataContextValue | null>(null);

export const SchoolDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<SchoolDatabaseSnapshot>(INITIAL_SCHOOL_DATA);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snapshot = await schoolRepository.fetchPublicSnapshot();
      setData(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load school information.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveSettings = async (next: SchoolSettings) => {
    const saved = await schoolRepository.updateSettings(next);
    setData((prev) => ({ ...prev, settings: saved }));
  };

  const savePrincipal = async (next: PrincipalMessage) => {
    const saved = await schoolRepository.updatePrincipal(next);
    setData((prev) => ({ ...prev, principal: saved }));
  };

  const saveProgramme = async (prog: AcademicProgramme) => {
    const saved = await schoolRepository.upsertProgramme(prog);
    setData((prev) => ({
      ...prev,
      programmes: prev.programmes.map((p) => (p.id === saved.id ? saved : p)),
    }));
  };

  const saveFacility = async (fac: Facility) => {
    const saved = await schoolRepository.upsertFacility(fac);
    setData((prev) => {
      const exists = prev.facilities.some((f) => f.id === saved.id);
      return {
        ...prev,
        facilities: exists
          ? prev.facilities.map((f) => (f.id === saved.id ? saved : f))
          : [...prev.facilities, saved],
      };
    });
  };

  const saveAnnouncement = async (item: Announcement) => {
    const saved = await schoolRepository.upsertAnnouncement(item);
    setData((prev) => {
      const exists = prev.announcements.some((a) => a.id === saved.id);
      const nextList = exists
        ? prev.announcements.map((a) => (a.id === saved.id ? saved : a))
        : [saved, ...prev.announcements];
      return { ...prev, announcements: nextList };
    });
  };

  const removeAnnouncement = async (id: string) => {
    await schoolRepository.deleteAnnouncement(id);
    setData((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
  };

  const saveEvent = async (item: SchoolEvent) => {
    const saved = await schoolRepository.upsertEvent(item);
    setData((prev) => {
      const exists = prev.events.some((e) => e.id === saved.id);
      return {
        ...prev,
        events: exists
          ? prev.events.map((e) => (e.id === saved.id ? saved : e))
          : [saved, ...prev.events],
      };
    });
  };

  const removeEvent = async (id: string) => {
    await schoolRepository.deleteEvent(id);
    setData((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
  };

  const saveGalleryImage = async (item: GalleryImage) => {
    const saved = await schoolRepository.upsertGalleryImage(item);
    setData((prev) => {
      const exists = prev.galleryImages.some((g) => g.id === saved.id);
      return {
        ...prev,
        galleryImages: exists
          ? prev.galleryImages.map((g) => (g.id === saved.id ? saved : g))
          : [saved, ...prev.galleryImages],
      };
    });
  };

  const removeGalleryImage = async (id: string) => {
    await schoolRepository.deleteGalleryImage(id);
    setData((prev) => ({
      ...prev,
      galleryImages: prev.galleryImages.filter((g) => g.id !== id),
    }));
  };

  const saveDisclosure = async (doc: DisclosureDocument) => {
    const saved = await schoolRepository.upsertDisclosure(doc);
    setData((prev) => ({
      ...prev,
      disclosures: prev.disclosures.map((d) => (d.id === saved.id ? saved : d)),
    }));
  };

  return (
    <SchoolDataContext.Provider
      value={{
        data,
        loading,
        error,
        refresh,
        saveSettings,
        savePrincipal,
        saveProgramme,
        saveFacility,
        saveAnnouncement,
        removeAnnouncement,
        saveEvent,
        removeEvent,
        saveGalleryImage,
        removeGalleryImage,
        saveDisclosure,
      }}
    >
      {children}
    </SchoolDataContext.Provider>
  );
};

export function useSchoolData(): SchoolDataContextValue {
  const ctx = useContext(SchoolDataContext);
  if (!ctx) {
    throw new Error('useSchoolData must be used inside SchoolDataProvider');
  }
  return ctx;
}
