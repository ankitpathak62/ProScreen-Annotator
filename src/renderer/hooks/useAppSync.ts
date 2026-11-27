import { useEffect, useState } from 'react';
import { DEFAULT_SETTINGS } from '@shared/constants';
import {
  AnnotationItem,
  AppSettings,
  DisplayInfo,
  RuntimeState,
} from '@shared/types';

const INITIAL_RUNTIME: RuntimeState = {
  activeTool: 'cursor',
  activeShape: 'rectangle',
  toolbarExpanded: false,
  annotationsVisible: true,
  selectedAnnotationId: null,
  canUndo: false,
  canRedo: false,
  annotationCount: 0,
  activePopover: 'none',
  colorTarget: 'pencil',
};

export function useAppSync() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [runtime, setRuntime] = useState<RuntimeState>(INITIAL_RUNTIME);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>([]);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    void window.proscreen.getInitialData().then((data) => {
      if (!mounted) return;
      setSettings(data.settings);
      setRuntime(data.runtime);
      setAnnotations(data.annotations);
      setDisplays(data.displays);
      setAppVersion(data.appVersion);
      setReady(true);
    });

    const unsubState = window.proscreen.onStateUpdated((next) => setRuntime(next));
    const unsubSettings = window.proscreen.onSettingsUpdated((next) => setSettings(next));
    const unsubDisplays = window.proscreen.onDisplaysUpdated((next) => setDisplays(next));
    const unsubAnnotations = window.proscreen.onAnnotationsUpdated((next) =>
      setAnnotations(next)
    );

    return () => {
      mounted = false;
      unsubState();
      unsubSettings();
      unsubDisplays();
      unsubAnnotations();
    };
  }, []);

  return { settings, runtime, annotations, displays, appVersion, ready };
}
