import * as Print from 'expo-print';
import { cacheDirectory, copyAsync, documentDirectory } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type Teacher = {
  id: string;
  name: string;
  subject: string;
  hours: number;
  color: string;
};

type TimetableCell = {
  teacher?: string;
  subject?: string;
  color?: string;
  isBreak?: boolean;
  breakLabel?: string;
};

type SectionTimetable = {
  name: string;
  grid: TimetableCell[][];
};

type TimetablePayload = {
  dayNames: string[];
  slotConfigs: SlotConfig[];
  sections: SectionTimetable[];
  stats: {
    totalTeachingSlots: number;
    requestedHours: number;
    unplacedHours: number;
  };
};

type SlotConfig = {
  label: string;
  isBreak?: boolean;
  breakLabel?: string;
};

const COLOR_POOL = [
  '#2563eb',
  '#0f766e',
  '#f97316',
  '#7c3aed',
  '#dc2626',
  '#0891b2',
  '#059669',
  '#b45309',
];

const DEFAULT_DAY_BANK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ACTIVE_DAY_COUNT = 5;

const FIXED_SLOTS: SlotConfig[] = [
  { label: '09:00 - 10:00' },
  { label: '10:00 - 11:00' },
  { label: '11:00 - 11:30', isBreak: true, breakLabel: 'Tea Break' },
  { label: '11:30 - 12:30' },
  { label: '12:30 - 13:30' },
  { label: '13:30 - 14:30', isBreak: true, breakLabel: 'Lunch Break' },
  { label: '14:30 - 15:30' },
  { label: '15:30 - 16:30' },
];

const SECTION_NAMES = ['Section A', 'Section B'];

export default function HomeScreen() {
  const [teacherName, setTeacherName] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [hoursPerWeek, setHoursPerWeek] = useState('');
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const [timetable, setTimetable] = useState<TimetablePayload | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const sectionsCount = SECTION_NAMES.length;
  const dayNames = useMemo(() => DEFAULT_DAY_BANK.slice(0, ACTIVE_DAY_COUNT), []);
  const slotConfigs = FIXED_SLOTS;
  const totalRequestedHours = useMemo(
    () => teachers.reduce((acc, item) => acc + item.hours, 0),
    [teachers],
  );

  const totalAvailableTeachingSlots =
    dayNames.length * slotConfigs.filter((slot) => !slot.isBreak).length * sectionsCount;

  const handleAddTeacher = () => {
    setStatusMessage(null);
    if (!teacherName.trim() || !subjectName.trim() || !hoursPerWeek.trim()) {
      Alert.alert('Missing details', 'Please provide name, subject, and hours.');
      return;
    }

    const parsedHours = Number(hoursPerWeek);
    if (Number.isNaN(parsedHours) || parsedHours <= 0) {
      Alert.alert('Invalid hours', 'Weekly hours must be a positive number.');
      return;
    }

    const newTeacher: Teacher = {
      id: `${Date.now()}`,
      name: teacherName.trim(),
      subject: subjectName.trim(),
      hours: Math.round(parsedHours),
      color: COLOR_POOL[teachers.length % COLOR_POOL.length],
    };

    setTeachers((prev) => [...prev, newTeacher]);
    setTeacherName('');
    setSubjectName('');
    setHoursPerWeek('');
  };

  const handleRemoveTeacher = (id: string) => {
    setTeachers((prev) => prev.filter((teacher) => teacher.id !== id));
    setStatusMessage(null);
  };

  const handleGenerate = () => {
    if (!teachers.length) {
      Alert.alert('Add teachers', 'Please add at least one teacher before generating.');
      return;
    }

    setIsGenerating(true);
    setStatusMessage(null);

    try {
      const sections: SectionTimetable[] = SECTION_NAMES.map((sectionName) => {

        const grid: TimetableCell[][] = dayNames.map(() =>
          slotConfigs.map((slot) =>
            slot.isBreak
              ? {
                  isBreak: true,
                  breakLabel: slot.breakLabel,
                }
              : {},
          ),
        );

        return { name: sectionName, grid };
      });

      type TeacherState = Teacher & {
        remainingTotal: number;
        sectionRemaining: number[];
        assigned: number;
      };
      const teacherState: TeacherState[] = teachers.map((teacher) => {
        const basePerSection = Math.floor(teacher.hours / sectionsCount);
        const remainder = teacher.hours % sectionsCount;
        const sectionRemaining = SECTION_NAMES.map((_, index) =>
          basePerSection + (index < remainder ? 1 : 0),
        );
        return {
          ...teacher,
          remainingTotal: teacher.hours,
          sectionRemaining,
          assigned: 0,
        };
      });

      dayNames.forEach((_, dayIndex) => {
        slotConfigs.forEach((slot, slotIndex) => {
          if (slot.isBreak) {
            return;
          }

          const slotAssignments = new Set<string>();

          sections.forEach((section, sectionIdx) => {
            const candidate = teacherState
              .filter(
                (teacher) =>
                  teacher.remainingTotal > 0 &&
                  teacher.sectionRemaining[sectionIdx] > 0 &&
                  !slotAssignments.has(teacher.id),
              )
              .sort((a, b) => {
                if (b.remainingTotal !== a.remainingTotal) {
                  return b.remainingTotal - a.remainingTotal;
                }
                if (a.assigned !== b.assigned) {
                  return a.assigned - b.assigned;
                }
                return a.name.localeCompare(b.name);
              })[0];

            if (!candidate) {
              return;
            }

            section.grid[dayIndex][slotIndex] = {
              teacher: candidate.name,
              subject: candidate.subject,
              color: candidate.color,
            };

            candidate.remainingTotal -= 1;
            candidate.sectionRemaining[sectionIdx] -= 1;
            candidate.assigned += 1;
            slotAssignments.add(candidate.id);
          });
        });
      });

      const unplacedHours = teacherState.reduce((acc, teacher) => acc + teacher.remainingTotal, 0);

      setTimetable({
        dayNames,
        slotConfigs,
        sections,
        stats: {
          totalTeachingSlots: totalAvailableTeachingSlots,
          requestedHours: totalRequestedHours,
          unplacedHours,
        },
      });

      if (unplacedHours > 0) {
        setStatusMessage(
          `Only ${totalAvailableTeachingSlots} teaching hours are available. ${unplacedHours} hour(s) could not be scheduled.`,
        );
      } else {
        setStatusMessage('Generated clash-free schedules for every section.');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportPdf = async () => {
    if (!timetable) {
      Alert.alert('No timetable', 'Generate a timetable before exporting.');
      return;
    }

    try {
      setIsExporting(true);
      setStatusMessage('Preparing PDF...');

      const html = buildPdfTemplate(timetable);
      const pdfFile = await Print.printToFileAsync({ html });
      const targetRoot = documentDirectory ?? cacheDirectory;
      const targetPath = targetRoot
        ? `${targetRoot}timetable-${Date.now()}.pdf`
        : pdfFile.uri;

      if (targetRoot) {
        await copyAsync({ from: pdfFile.uri, to: targetPath });
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(targetPath, {
          dialogTitle: 'Share timetable PDF',
        });
        setStatusMessage('PDF generated and sharing sheet opened.');
      } else {
        setStatusMessage(`PDF saved locally: ${targetPath}`);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Export failed', 'Unable to generate the PDF timetable.');
    } finally {
      setIsExporting(false);
    }
  };

  const timelineSummary = timetable?.stats;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.select({ ios: 'padding', android: undefined })}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.h1}>Daily College Timetable Generator</Text>
        <Text style={styles.subtitle}>
          Capture teacher availability, create multi-section schedules, and export them as PDF files
          with guaranteed clash-free assignments.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add teacher availability</Text>
          <TextInput
            placeholder="Teacher name"
            value={teacherName}
            onChangeText={setTeacherName}
            style={styles.input}
          />
          <TextInput
            placeholder="Subject / Course"
            value={subjectName}
            onChangeText={setSubjectName}
            style={styles.input}
          />
          <TextInput
            placeholder="Available hours per week"
            value={hoursPerWeek}
            onChangeText={(text) => setHoursPerWeek(text.replace(/[^0-9]/g, ''))}
            keyboardType="numeric"
            style={styles.input}
          />
          <TouchableOpacity style={styles.button} onPress={handleAddTeacher}>
            <Text style={styles.buttonLabel}>Add to pool</Text>
          </TouchableOpacity>
        </View>

        {!!teachers.length && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Current teacher pool</Text>
            {teachers.map((teacher) => (
              <View key={teacher.id} style={styles.teacherRow}>
                <View style={[styles.colorSwatch, { backgroundColor: teacher.color }]} />
                <View style={styles.teacherInfo}>
                  <Text style={styles.teacherName}>{teacher.name}</Text>
                  <Text style={styles.teacherSubject}>
                    {teacher.subject} • {teacher.hours}h / week
                  </Text>
                </View>
                <TouchableOpacity onPress={() => handleRemoveTeacher(teacher.id)}>
                  <Text style={styles.removeAction}>Remove</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Schedule settings</Text>
          <Text style={styles.helperText}>
            Sessions run Monday to Friday from 09:00 to 16:30, with fixed tea (11:00-11:30) and lunch
            (13:30-14:30) breaks. Timetables are produced for Section A and Section B automatically.
          </Text>
          <View style={styles.slotLegend}>
            {slotConfigs.map((slot) => (
              <View key={slot.label} style={styles.slotLegendRow}>
                <Text style={styles.slotLegendLabel}>{slot.label}</Text>
                {slot.isBreak ? (
                  <Text style={styles.breakBadge}>{slot.breakLabel}</Text>
                ) : (
                  <Text style={styles.slotBadge}>Class</Text>
                )}
              </View>
            ))}
          </View>
        </View>

        <TouchableOpacity
          onPress={handleGenerate}
          style={[styles.button, isGenerating && styles.buttonDisabled]}
          disabled={isGenerating || !teachers.length}>
          <Text style={styles.buttonLabel}>
            {isGenerating ? 'Generating…' : 'Generate timetables'}
          </Text>
        </TouchableOpacity>

        {timelineSummary && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Summary</Text>
            <Text style={styles.summaryText}>
              Sections: <Text style={styles.summaryHighlight}>{sectionsCount}</Text>
            </Text>
            <Text style={styles.summaryText}>
              Total capacity:{' '}
              <Text style={styles.summaryHighlight}>{timelineSummary.totalTeachingSlots} hours</Text>
            </Text>
            <Text style={styles.summaryText}>
              Requested hours:{' '}
              <Text style={styles.summaryHighlight}>{timelineSummary.requestedHours} hours</Text>
            </Text>
            <Text style={styles.summaryText}>
              Unplaced hours:{' '}
              <Text
                style={[
                  styles.summaryHighlight,
                  timelineSummary.unplacedHours > 0 && styles.summaryWarning,
                ]}>
                {timelineSummary.unplacedHours}
              </Text>
            </Text>
          </View>
        )}

        {statusMessage && (
          <View style={styles.statusBanner}>
            <Text style={styles.statusText}>{statusMessage}</Text>
          </View>
        )}

        {timetable && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Week overview</Text>
              {timetable.sections.map((section) => (
                <SectionGrid
                  key={section.name}
                  section={section}
                  dayNames={timetable.dayNames}
                  slotConfigs={timetable.slotConfigs}
                />
              ))}
            </View>
            <TouchableOpacity
              onPress={handleExportPdf}
              style={[styles.button, styles.secondaryButton, isExporting && styles.buttonDisabled]}
              disabled={isExporting}>
              <Text style={styles.buttonLabel}>
                {isExporting ? 'Preparing PDF…' : 'Download as PDF'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const SectionGrid = ({
  section,
  dayNames,
  slotConfigs,
}: {
  section: SectionTimetable;
  dayNames: string[];
  slotConfigs: SlotConfig[];
}) => {
  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>{section.name}</Text>
      <ScrollView horizontal>
        <View>
          <View style={styles.tableRow}>
            <View style={[styles.tableCell, styles.timeHeaderCell]}>
              <Text style={styles.tableHeaderText}>Time</Text>
            </View>
            {dayNames.map((day) => (
              <View key={day} style={[styles.tableCell, styles.dayHeaderCell]}>
                <Text style={styles.tableHeaderText}>{day}</Text>
              </View>
            ))}
          </View>
          {slotConfigs.map((slot, slotIndex) => (
            <View key={slot.label} style={styles.tableRow}>
              <View style={[styles.tableCell, styles.timeCell]}>
                <Text style={styles.tableTimeText}>{slot.label}</Text>
              </View>
              {dayNames.map((_, dayIndex) => {
                const cell = section.grid[dayIndex]?.[slotIndex];
                if (!cell) {
                  return (
                    <View
                      key={`${dayIndex}-${slotIndex}`}
                      style={[styles.tableCell, styles.emptyCell]}>
                      <Text style={styles.cellText}>—</Text>
                    </View>
                  );
                }

                if (cell.isBreak) {
                  return (
                    <View
                      key={`${dayIndex}-${slotIndex}`}
                      style={[styles.tableCell, styles.breakCell]}>
                      <Text style={styles.breakText}>{cell.breakLabel ?? 'Break'}</Text>
                    </View>
                  );
                }

                if (!cell.teacher) {
                  return (
                    <View
                      key={`${dayIndex}-${slotIndex}`}
                      style={[styles.tableCell, styles.emptyCell]}>
                      <Text style={styles.cellText}>Free</Text>
                    </View>
                  );
                }

                return (
                  <View
                    key={`${dayIndex}-${slotIndex}`}
                    style={[
                      styles.tableCell,
                      styles.sessionCell,
                      cell.color && { borderColor: cell.color },
                    ]}>
                    <Text style={styles.cellTeacher}>{cell.teacher}</Text>
                    <Text style={styles.cellSubject}>{cell.subject}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const buildPdfTemplate = (payload: TimetablePayload) => {
  const { dayNames, slotConfigs, sections } = payload;

  const sectionsHtml = sections
    .map((section) => {
      const rows = slotConfigs
        .map((slot, slotIndex) => {
          const cells = dayNames
            .map((_, dayIndex) => {
              const cell = section.grid[dayIndex]?.[slotIndex];
              if (!cell) {
                return '<td>—</td>';
              }
              if (cell.isBreak) {
                return `<td style="background:#fef3c7;font-weight:600;">${cell.breakLabel ?? 'Break'}</td>`;
              }
              if (!cell.teacher) {
                return '<td>Free</td>';
              }
              return `<td><strong>${cell.teacher}</strong><br/><small>${cell.subject}</small></td>`;
            })
            .join('');

          return `<tr><td>${slot.label}</td>${cells}</tr>`;
        })
        .join('');

      return `
        <h2 style="margin-top:32px;">${section.name}</h2>
        <table>
          <thead>
            <tr>
              <th>Time</th>
              ${dayNames.map((day) => `<th>${day}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    })
    .join('');

  return `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          body { font-family: Arial, sans-serif; padding: 32px; }
          h1 { text-align: center; }
          table { width: 100%; border-collapse: collapse; margin-top: 12px; }
          th, td { border: 1px solid #e5e7eb; padding: 8px; text-align: center; }
          th { background: #2563eb; color: white; }
          td { min-width: 120px; }
        </style>
      </head>
      <body>
        <h1>Weekly Timetable</h1>
        ${sectionsHtml}
      </body>
    </html>
  `;
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  container: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  h1: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    color: '#475569',
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  helperText: {
    color: '#475569',
    marginBottom: 12,
    lineHeight: 18,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    backgroundColor: '#f8fafc',
  },
  button: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: '#0f766e',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonLabel: {
    color: '#ffffff',
    fontWeight: '600',
  },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  colorSwatch: {
    width: 20,
    height: 20,
    borderRadius: 999,
  },
  teacherInfo: {
    flex: 1,
  },
  teacherName: {
    fontWeight: '600',
    fontSize: 15,
  },
  teacherSubject: {
    color: '#475569',
  },
  removeAction: {
    color: '#dc2626',
    fontWeight: '600',
  },
  inlineFields: {
    flexDirection: 'row',
    gap: 12,
  },
  inlineField: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 6,
  },
  slotLegend: {
    marginTop: 8,
    gap: 6,
  },
  slotLegendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  slotLegendLabel: {
    fontWeight: '600',
  },
  slotBadge: {
    backgroundColor: '#dbeafe',
    color: '#1d4ed8',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: '600',
  },
  breakBadge: {
    backgroundColor: '#fef3c7',
    color: '#92400e',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: '600',
  },
  summaryText: {
    fontSize: 14,
    color: '#1f2937',
    marginBottom: 6,
  },
  summaryHighlight: {
    fontWeight: '700',
  },
  summaryWarning: {
    color: '#dc2626',
  },
  statusBanner: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#e0f2fe',
  },
  statusText: {
    color: '#0369a1',
    textAlign: 'center',
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  tableRow: {
    flexDirection: 'row',
  },
  tableCell: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 8,
    minWidth: 120,
    justifyContent: 'center',
  },
  dayHeaderCell: {
    backgroundColor: '#eff6ff',
  },
  timeHeaderCell: {
    backgroundColor: '#dbeafe',
    minWidth: 140,
  },
  tableHeaderText: {
    fontWeight: '700',
    textAlign: 'center',
  },
  timeCell: {
    minWidth: 140,
    backgroundColor: '#f8fafc',
  },
  tableTimeText: {
    fontWeight: '600',
    textAlign: 'center',
  },
  sessionCell: {
    minHeight: 70,
    borderRadius: 8,
  },
  breakCell: {
    backgroundColor: '#fef3c7',
  },
  breakText: {
    textAlign: 'center',
    fontWeight: '600',
    color: '#92400e',
  },
  cellTeacher: {
    fontWeight: '700',
    textAlign: 'center',
  },
  cellSubject: {
    textAlign: 'center',
    color: '#475569',
  },
  cellText: {
    textAlign: 'center',
    color: '#94a3b8',
  },
  emptyCell: {
    backgroundColor: '#f1f5f9',
  },
});
