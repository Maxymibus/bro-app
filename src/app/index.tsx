import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { isOnboarded } from '../settings/store';

export default function Start() {
  const [target, setTarget] = useState<'/onboarding' | '/home'>();

  useEffect(() => {
    isOnboarded().then((done) => setTarget(done ? '/home' : '/onboarding'));
  }, []);

  return target ? <Redirect href={target} /> : null;
}
