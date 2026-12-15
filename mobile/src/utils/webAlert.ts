import { Alert, Platform, type AlertButton } from 'react-native';

// react-native-web ships Alert.alert as an empty function, so every warning,
// validation message and confirmation in the app was silently dropped in the
// browser. Route them to the browser's own dialogs instead.
export function installWebAlert() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;

  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const text = message ? `${title}\n\n${message}` : title;
    const actions = buttons ?? [];
    const cancel = actions.find((button) => button.style === 'cancel');
    const confirmAction = actions.find((button) => button !== cancel);

    if (cancel && confirmAction) {
      if (window.confirm(text)) confirmAction.onPress?.();
      else cancel.onPress?.();
      return;
    }

    window.alert(text);
    actions[0]?.onPress?.();
  };
}
