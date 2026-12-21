// Drop-in Text, TextInput, Pressable and Alert: same props, refs and look as React Native's,
// but what the user reads comes out in their language.
import { Children, type ComponentProps, type ElementRef, forwardRef, isValidElement, type ReactNode } from 'react';
import {
  Alert as RNAlert,
  type AlertButton,
  type AlertOptions,
  Pressable as RNPressable,
  Text as RNText,
  TextInput as RNTextInput,
} from 'react-native';
import type { Language } from '../shared/core';
import { latinToCyrillic, scriptOf, toScript } from './cyrillic';
import { translateNow, useReaderLanguage, useTranslated } from './TranslatorProvider';

type TranslateMode = 'auto' | 'name' | 'none';

/** One run of plain text inside a Text; renders a bare string, so the parent's style applies. */
function TranslatedRun({ text, mode, lang }: { text: string; mode: TranslateMode; lang?: Language }) {
  const reader = useReaderLanguage();
  const sameLanguage = lang === reader;
  const onlyScript = mode === 'name' || (lang === 'uz-Latn' && reader === 'uz-Cyrl');
  const translated = useTranslated(mode === 'auto' && !sameLanguage && !onlyScript ? text : undefined);
  if (mode === 'none' || sameLanguage) return <>{text}</>;
  if (lang === 'uz-Latn' && reader === 'uz-Cyrl') return <>{latinToCyrillic(text)}</>;
  if (onlyScript) return <>{toScript(text, scriptOf(reader), reader)}</>;
  return <>{translated ?? text}</>;
}

/**
 * Adjacent strings and numbers are joined into one run ("Jami ", 20, " t" → "Jami 20 t"),
 * so the translator sees the whole phrase and keeps "20 t" together. Elements are left alone.
 */
function translateChildren(children: ReactNode, mode: TranslateMode, lang?: Language): ReactNode {
  if (mode === 'none') return children;
  const list = Children.toArray(children);
  if (!list.some((child) => typeof child === 'string')) return children;
  const out: ReactNode[] = [];
  let run = '';
  const flush = () => {
    if (run) out.push(<TranslatedRun key={`t${out.length}`} text={run} mode={mode} lang={lang} />);
    run = '';
  };
  for (const child of list) {
    if (typeof child === 'string' || typeof child === 'number') { run += String(child); continue; }
    flush();
    out.push(isValidElement(child) ? child : child);
  }
  flush();
  return out;
}

type TextProps = ComponentProps<typeof RNText> & {
  /** auto: translate; name: only change script (people, companies, places); none: as is. */
  translate?: TranslateMode;
  /** Language the content was written in; same as the reader's → shown as is. */
  lang?: Language;
};

export const Text = forwardRef<ElementRef<typeof RNText>, TextProps>(function Text(
  { translate = 'auto', lang, children, accessibilityLabel, ...rest },
  ref,
) {
  const label = useTranslated(translate === 'auto' ? accessibilityLabel : undefined);
  return (
    <RNText ref={ref} accessibilityLabel={label ?? accessibilityLabel} {...rest}>
      {translateChildren(children, translate, lang)}
    </RNText>
  );
});

export const TextInput = forwardRef<ElementRef<typeof RNTextInput>, ComponentProps<typeof RNTextInput>>(function TextInput(
  { placeholder, accessibilityLabel, ...rest },
  ref,
) {
  const shownPlaceholder = useTranslated(placeholder);
  const label = useTranslated(accessibilityLabel);
  return <RNTextInput ref={ref} placeholder={shownPlaceholder} accessibilityLabel={label} {...rest} />;
});

/** A person's or company's name in the reader's script (Ali → Али for Cyrillic readers); never translated. */
export function useNameText(name: string): string {
  return nameIn(useReaderLanguage(), name);
}

/** Same as useNameText, for lists: pass the reader from useReaderLanguage(). */
export function nameIn(reader: Language, name: string): string {
  return toScript(name, scriptOf(reader), reader);
}

export const Pressable = forwardRef<
  ElementRef<typeof RNPressable>,
  ComponentProps<typeof RNPressable> & { /** none: the label is already in the reader's language. */ translate?: 'auto' | 'none' }
>(function Pressable({ accessibilityLabel, translate = 'auto', ...rest }, ref) {
  const translated = useTranslated(translate === 'auto' ? accessibilityLabel : undefined);
  const label = translate === 'auto' ? translated : accessibilityLabel;
  return <RNPressable ref={ref} accessibilityLabel={label} {...rest} />;
});

/** Same as React Native's Alert, with the title, message and button texts translated first. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions) {
    void (async () => {
      const [shownTitle, shownMessage, ...labels] = await Promise.all([
        translateNow(title),
        message ? translateNow(message) : Promise.resolve(message),
        ...(buttons ?? []).map((button) => (button.text ? translateNow(button.text) : Promise.resolve(button.text))),
      ]);
      const shownButtons = buttons?.map((button, i) => ({ ...button, text: labels[i] }));
      RNAlert.alert(shownTitle, shownMessage, shownButtons, options);
    })();
  },
  prompt: RNAlert.prompt,
};
