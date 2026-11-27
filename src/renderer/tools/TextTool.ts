import { AppSettings, Point, TextAnnotation } from '@shared/types';
import { buildTemporaryMeta, createAnnotationId } from './TemporaryTool';

export class TextTool {
  public createDraft(point: Point, settings: AppSettings): TextAnnotation {
    const isNeon =
      settings.brush.brushMode === 'neon' ||
      settings.brush.brushMode === 'neon-gradient';
    return {
      id: createAnnotationId('text'),
      kind: 'text',
      zIndex: 999999,
      createdAt: Date.now(),
      x: point.x,
      y: point.y,
      width: 240,
      height: Math.max(36, Math.round(settings.brush.textFontSize * 1.4)),
      text: '',
      fontSize: settings.brush.textFontSize,
      bold: settings.brush.textBold,
      color: settings.colors.pencil.solidColor,
      opacity: settings.colors.pencil.opacity,
      useNeon: isNeon,
      neon: { ...settings.brush.neon },
      temporary: buildTemporaryMeta(settings),
    };
  }
}
