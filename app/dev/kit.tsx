import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../../src/theme';
import {
  Avatar,
  BarSticks,
  Button,
  Card,
  Icon,
  Input,
  Logo,
  ProgressBar,
  ProgressPill,
  Segmented,
  TextTabs,
  TickDial,
} from '../../src/components/ui';

export default function DevKitScreen() {
  const [seg, setSeg] = useState<'a' | 'b'>('a');
  const [tab, setTab] = useState<'m' | 'w' | 'y'>('m');
  const [text, setText] = useState('ali@email.com');

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.row}>
          <Logo size={40} />
          <Text style={styles.title}>Karti UI Kit</Text>
        </View>

        <Card style={styles.section}>
          <Text style={styles.heading}>Buttons</Text>
          <Button
            label="Gal"
            rightCircle={<Icon name="chevron" size={20} color={colors.textPrimary} />}
          />
          <Button label="Hadaf Cusub" variant="soft" />
          <Button label="Ku dar" variant="lime" size="md" />
        </Card>

        <Card style={styles.section}>
          <Text style={styles.heading}>Inputs & Segmented</Text>
          <Input
            label="Email"
            value={text}
            onChangeText={setText}
            leftIcon={<Icon name="mail" size={18} color={colors.textSecondary} />}
          />
          <Segmented
            options={[
              { value: 'a' as const, label: 'SO' },
              { value: 'b' as const, label: 'EN' },
            ]}
            value={seg}
            onChange={setSeg}
            onCanvas
          />
          <TextTabs
            options={[
              { value: 'm' as const, label: 'Bishan' },
              { value: 'w' as const, label: 'Todobaadka' },
              { value: 'y' as const, label: 'Sanadka' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </Card>

        <Card style={styles.section}>
          <Text style={styles.heading}>Data Viz & Avatars</Text>
          <View style={styles.row}>
            <Avatar text="AH" size={44} variant="ink" />
            <Avatar text="A" size={44} variant="lime" />
          </View>
          <View style={styles.barRow}>
            <ProgressPill percent={48} variant="onLight" />
          </View>
          <View style={styles.barRow}>
            <ProgressBar percent={65} />
          </View>
          <BarSticks values={[22, 34, 18, 40, 52, 28, 14]} />
          <TickDial
            percent={16}
            topLabel="La kaydiyay"
            centerTop="$800"
            centerBottom="ee $5,000"
            minLabel="$0"
            maxLabel="$5,000"
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    padding: 20,
    gap: 16,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.textPrimary,
  },
  section: {
    gap: 12,
  },
  heading: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.textPrimary,
  },
  barRow: {
    height: 36,
    justifyContent: 'center',
  },
});
