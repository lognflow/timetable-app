import { StyleSheet } from 'react-native';

import { Collapsible } from '@/components/ui/collapsible';
import ParallaxScrollView from '@/components/parallax-scroll-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Fonts } from '@/constants/theme';

export default function TabTwoScreen() {
  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: '#D0D0D0', dark: '#353636' }}
      headerImage={
        <IconSymbol
          size={310}
          color="#808080"
          name="calendar.badge.checkmark"
          style={styles.headerImage}
        />
      }>
      <ThemedView style={styles.titleContainer}>
        <ThemedText
          type="title"
          style={{
            fontFamily: Fonts.rounded,
          }}>
          How it works
        </ThemedText>
      </ThemedView>
      <ThemedText>
        Use this guide to understand how the Daily College Timetable Generator allocates sessions
        and how to interpret the final multi-section timetable.
      </ThemedText>
      <Collapsible title="1. Capture availability">
        <ThemedText>
          Add each teacher along with their primary subject and the total number of hours they can
          teach in a week. The generator uses these numbers as discrete one-hour blocks when
          creating the schedule.
        </ThemedText>
      </Collapsible>
      <Collapsible title="2. Day structure">
        <ThemedText>
          Classes always run Monday to Friday, 09:00–16:30, with a 30-minute tea break at 11:00 and
          a one-hour lunch break at 13:30. These timings are fixed, which keeps every section aligned
          for easy supervision.
        </ThemedText>
      </Collapsible>
      <Collapsible title="3. Clash-free scheduling logic">
        <ThemedText>
          The generator distributes teachers in a greedy round-robin cycle and evaluates Section A
          followed by Section B for every slot. Each teacher&apos;s weekly hours are pre-split evenly
          between the two sections (e.g., 8 hours → 4 per section). Once a teacher is picked for a
          given day/time, they cannot be assigned elsewhere in that slot, so cross-section clashes
          are impossible.
        </ThemedText>
      </Collapsible>
      <Collapsible title="4. Reviewing the grid">
        <ThemedText>
          After generating, scroll through Section A and Section B. Each row corresponds to a day,
          each column to a fixed slot, and break cells are highlighted for quick scanning. Use the
          capacity summary above the tables to see whether any hours were left unscheduled.
        </ThemedText>
      </Collapsible>
      <Collapsible title="Troubleshooting tips">
        <ThemedText>
          If the app reports leftover hours, reduce each teacher&apos;s weekly allocation to fit the
          total number of teaching slots (5 days × 6 sessions × 2 sections). Double-check teacher
          inputs for typos—availability must be whole hours.
        </ThemedText>
      </Collapsible>
    </ParallaxScrollView>
  );
}

const styles = StyleSheet.create({
  headerImage: {
    color: '#808080',
    bottom: -90,
    left: -35,
    position: 'absolute',
  },
  titleContainer: {
    flexDirection: 'row',
    gap: 8,
  },
});
