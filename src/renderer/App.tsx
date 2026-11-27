import React, { useMemo } from 'react';
import { WindowRole } from '@shared/types';
import { FloatingButtonView } from '@renderer/components/FloatingButton/FloatingButtonView';
import { OverlayView } from '@renderer/components/Overlay/OverlayView';
import { SettingsWindow } from '@renderer/components/SettingsWindow/SettingsWindow';
import { ToolbarView } from '@renderer/components/Toolbar/ToolbarView';
import { useAppSync } from '@renderer/hooks/useAppSync';

export const App: React.FC = () => {
  const { settings, runtime, annotations, displays, appVersion, ready } = useAppSync();

  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const role = (params.get('role') as WindowRole) || 'toolbar';
  const displayId = Number(params.get('displayId') || '0');
  const initialTab = params.get('tab') || undefined;

  if (!ready) {
    return null;
  }

  switch (role) {
    case 'floating-button':
      return <FloatingButtonView settings={settings} runtime={runtime} />;

    case 'toolbar':
      return (
        <ToolbarView
          settings={settings}
          runtime={runtime}
          annotations={annotations}
        />
      );

    case 'overlay':
      return (
        <OverlayView
          displayId={displayId}
          settings={settings}
          runtime={runtime}
          annotations={annotations}
          displays={displays}
        />
      );

    case 'settings':
      return (
        <SettingsWindow
          settings={settings}
          displays={displays}
          appVersion={appVersion}
          initialTab={initialTab}
        />
      );
  }
};

export default App;
