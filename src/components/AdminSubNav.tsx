import React from 'react';
import { useRouter } from 'expo-router';
import { useI18n } from '../i18n';
import { TextTabs } from './ui';

export type AdminTabKey = 'users' | 'all-data' | 'audit' | 'recycle-bin';

export function AdminSubNav({ active }: { active: AdminTabKey }) {
  const router = useRouter();
  const { t } = useI18n();

  const onChange = (next: AdminTabKey) => {
    if (next === active) return;
    router.replace(`/(tabs)/admin/${next}`);
  };

  return (
    <TextTabs
      options={[
        { value: 'users' as const, label: t('nav.users') },
        { value: 'all-data' as const, label: t('nav.data') },
        { value: 'audit' as const, label: t('nav.audit') },
        { value: 'recycle-bin' as const, label: t('nav.recycle') },
      ]}
      value={active}
      onChange={onChange}
    />
  );
}
