import { ConnectSheet } from '../screens/sheets/ConnectSheet';
import { GuideSheet } from '../screens/sheets/GuideSheet';
import { PackSheet } from '../screens/sheets/PackSheet';
import { PhotoSheet } from '../screens/sheets/PhotoSheet';
import { RecipeSheet } from '../screens/sheets/RecipeSheet';
import { SettingsSheet } from '../screens/sheets/SettingsSheet';
import { CameraPickerSheet } from '../screens/sheets/CameraPickerSheet';
import { useUiStore } from '../store/useUiStore';

export function OverlayHost() {
  const overlay = useUiStore((s) => s.overlay);
  const closeOverlay = useUiStore((s) => s.closeOverlay);
  if (!overlay) return null;
  switch (overlay.type) {
    case 'connect':
      return <ConnectSheet method={overlay.method} onClose={closeOverlay} />;
    case 'camera':
      return <CameraPickerSheet onClose={closeOverlay} />;
    case 'settings':
      return <SettingsSheet onClose={closeOverlay} />;
    case 'guide':
      return <GuideSheet topic={overlay.topic} returnTo={overlay.returnTo} onClose={closeOverlay} />;
    case 'recipe':
      return <RecipeSheet recipeId={overlay.recipeId} onClose={closeOverlay} />;
    case 'pack':
      return <PackSheet packId={overlay.packId} onClose={closeOverlay} />;
    case 'photo':
      return <PhotoSheet itemId={overlay.itemId} onClose={closeOverlay} />;
    case 'sdcard':
      return <GuideSheet topic="sdcard" onClose={closeOverlay} />;
    default:
      return null;
  }
}
