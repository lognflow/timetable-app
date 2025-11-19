import { StyleSheet } from 'react-native';

import { Collapsible } from '@/components/ui/collapsible';
import { ExternalLink } from '@/components/external-link';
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
        and how to make the most of the PDF export workflow.
      </ThemedText>
      <Collapsible title="1. Capture availability">
        <ThemedText>
          Add each teacher along with their primary subject and the total number of hours they can
          teach in a week. The generator uses these numbers as discrete one-hour blocks when
          creating the schedule.
        </ThemedText>
      </Collapsible>
      <Collapsible title="2. Configure the day structure">
        <ThemedText>
          By default the week spans five days with seven total slots per day (including a break).
          You can expand up to seven days or reduce to a shorter week, adjust slot duration, and
          choose where the common break sits.
        </ThemedText>
      </Collapsible>
      <Collapsible title="3. Clash-free scheduling logic">
        <ThemedText>
          The generator distributes teachers in a greedy round-robin cycle, always picking the
          person with the most remaining hours and spreading them evenly across the week. Each time
          slot belongs to a single teacher, so double-bookings are impossible by design.
        </ThemedText>
      </Collapsible>
      <Collapsible title="4. Exporting the PDF">
        <ThemedText>
          Once you are satisfied with the grid, tap “Download as PDF”. We rely on{' '}
          <ThemedText type="defaultSemiBold">expo-print</ThemedText> to render an HTML table into a
          PDF and <ThemedText type="defaultSemiBold">expo-sharing</ThemedText> to open the native
          share sheet on Android devices.
        </ThemedText>
        <ExternalLink href="https://docs.expo.dev/versions/latest/sdk/print/">
          <ThemedText type="link">Expo Print documentation</ThemedText>
        </ExternalLink>
      </Collapsible>
      <Collapsible title="Troubleshooting tips">
        <ThemedText>
          If the app reports leftover hours, increase the number of teaching slots or reduce each
          teacher&apos;s weekly allocation. When sharing is unavailable (for example on the web),
          the PDF is still saved to your app&apos;s document directory for manual retrieval.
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
