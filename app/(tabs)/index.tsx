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
};

type TimetablePayload = {
  dayNames: string[];
  slotLabels: string[];
  grid: TimetableCell[][];
  stats: {
    totalTeachingSlots: number;
    requestedHours: number;
    unplacedHours: number;
  };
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

const DEFAULT_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function HomeScreen() {
  const [teacherName, setTeacherName] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [hoursPerWeek, setHoursPerWeek] = useState('');
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const [daysInput, setDaysInput] = useState('5');
  const [slotsInput, setSlotsInput] = useState('7');
  const [breakInput, setBreakInput] = useState('4');
  const [startHourInput, setStartHourInput] = useState('9');
  const [slotDurationInput, setSlotDurationInput] = useState('60');

  const [timetable, setTimetable] = useState<TimetablePayload | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const daysCount = useMemo(() => sanitizeNumber(daysInput, 1, 7), [daysInput]);
  const slotsPerDay = useMemo(() => sanitizeNumber(slotsInput, 3, 10), [slotsInput]);
  const breakSlotIndex = useMemo(() => {
    if (!breakInput) {
      return null;
    }
    const numeric = Number(breakInput);
    if (Number.isNaN(numeric)) {
      return null;
    }
    const zeroBased = Math.floor(numeric) - 1;
    return Math.min(Math.max(zeroBased, 0), slotsPerDay - 1);
  }, [breakInput, slotsPerDay]);
  const dayNames = useMemo(() => {
    if (!daysCount) {
      return [];
    }
    if (daysCount <= DEFAULT_DAYS.length) {
      return DEFAULT_DAYS.slice(0, daysCount);
    }
    return Array.from({ length: daysCount }, (_, index) => `Day ${index + 1}`);
  }, [daysCount]);

  const totalRequestedHours = useMemo(
    () => teachers.reduce((acc, item) => acc + item.hours, 0),
    [teachers],
  );

  function sanitizeNumber(value: string, min: number, max: number) {
    const numeric = Number(value);
    if (Number.isNaN(numeric)) {
      return min;
    }
    return Math.min(Math.max(Math.floor(numeric), min), max);
  }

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

  const buildSlotLabels = (durationMinutes: number, startHour: number) => {
    return Array.from({ length: slotsPerDay }, (_, slotIndex) => {
      const slotStartMinutes = startHour * 60 + slotIndex * durationMinutes;
      const slotEndMinutes = slotStartMinutes + durationMinutes;
      return `${humanizeMinutes(slotStartMinutes)} - ${humanizeMinutes(slotEndMinutes)}`;
    });
  };

  const handleGenerate = () => {
    if (!teachers.length) {
      Alert.alert('Add teachers', 'Please add at least one teacher before generating.');
      return;
    }

    const durationMinutes = sanitizeNumber(slotDurationInput, 30, 120);
    const startHour = sanitizeNumber(startHourInput, 7, 12);

    const slotLabels = buildSlotLabels(durationMinutes, startHour);
    const breakIndex = breakSlotIndex ?? null;

    setIsGenerating(true);
    setStatusMessage(null);

    try {
      const matrix: TimetableCell[][] = Array.from({ length: dayNames.length }, () =>
        Array.from({ length: slotsPerDay }, (_, slotIndex) => ({
          isBreak: breakIndex !== null && slotIndex === breakIndex,
        })),
      );

      const teachingPositions: { dayIndex: number; slotIndex: number }[] = [];
      matrix.forEach((day, dayIndex) => {
        day.forEach((cell, slotIndex) => {
          if (!cell.isBreak) {
            teachingPositions.push({ dayIndex, slotIndex });
          }
        });
      });

      const totalTeachingSlots = teachingPositions.length;
      const queue = teachers.map((teacher) => ({
        ...teacher,
        remaining: teacher.hours,
        assigned: 0,
      }));

      teachingPositions.forEach(({ dayIndex, slotIndex }) => {
        queue.sort((a, b) => {
          if (b.remaining !== a.remaining) {
            return b.remaining - a.remaining;
          }
          if (a.assigned !== b.assigned) {
            return a.assigned - b.assigned;
          }
          return a.name.localeCompare(b.name);
        });
        const nextTeacher = queue.find((teacher) => teacher.remaining > 0);
        if (!nextTeacher) {
          return;
        }

        matrix[dayIndex][slotIndex] = {
          teacher: nextTeacher.name,
          subject: nextTeacher.subject,
          color: nextTeacher.color,
        };

        nextTeacher.remaining -= 1;
        nextTeacher.assigned += 1;
      });

      const unplacedHours = queue.reduce((acc, teacher) => acc + teacher.remaining, 0);

      setTimetable({
        dayNames,
        slotLabels,
        grid: matrix,
        stats: {
          totalTeachingSlots,
          requestedHours: totalRequestedHours,
          unplacedHours,
        },
      });

      if (unplacedHours > 0) {
        setStatusMessage(
          `Not enough teaching slots for all availability. ${unplacedHours} hour(s) still unassigned.`,
        );
      } else {
        setStatusMessage('Timetable generated successfully with zero clashes.');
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
          Capture teacher availability, auto-build a clash-free schedule, and export it as PDF for
          easy sharing.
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
          <View style={styles.inlineFields}>
            <View style={styles.inlineField}>
              <Text style={styles.label}>Days / week</Text>
              <TextInput
                value={daysInput}
                onChangeText={(text) => setDaysInput(text.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                style={styles.input}
                placeholder="5"
              />
            </View>
            <View style={styles.inlineField}>
              <Text style={styles.label}>Slots / day</Text>
              <TextInput
                value={slotsInput}
                onChangeText={(text) => setSlotsInput(text.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                style={styles.input}
                placeholder="7"
              />
            </View>
          </View>
          <View style={styles.inlineFields}>
            <View style={styles.inlineField}>
              <Text style={styles.label}>Break slot (1-index)</Text>
              <TextInput
                value={breakInput}
                onChangeText={(text) => setBreakInput(text.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                style={styles.input}
                placeholder="4"
              />
            </View>
            <View style={styles.inlineField}>
              <Text style={styles.label}>Start hour (24h)</Text>
              <TextInput
                value={startHourInput}
                onChangeText={(text) => setStartHourInput(text.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                style={styles.input}
                placeholder="9"
              />
            </View>
          </View>
          <View style={styles.inlineFields}>
            <View style={styles.inlineField}>
              <Text style={styles.label}>Slot duration (minutes)</Text>
              <TextInput
                value={slotDurationInput}
                onChangeText={(text) => setSlotDurationInput(text.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                style={styles.input}
                placeholder="60"
              />
            </View>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleGenerate}
          style={[styles.button, isGenerating && styles.buttonDisabled]}
          disabled={isGenerating || !teachers.length}>
          <Text style={styles.buttonLabel}>
            {isGenerating ? 'Generating…' : 'Generate timetable'}
          </Text>
        </TouchableOpacity>

        {timelineSummary && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Summary</Text>
            <Text style={styles.summaryText}>
              Teaching capacity:{' '}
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
              <TimetableGrid timetable={timetable} />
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

const TimetableGrid = ({ timetable }: { timetable: TimetablePayload }) => {
  const { dayNames, slotLabels, grid } = timetable;

  return (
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
        {slotLabels.map((label, slotIndex) => (
          <View key={label} style={styles.tableRow}>
            <View style={[styles.tableCell, styles.timeCell]}>
              <Text style={styles.tableTimeText}>{label}</Text>
            </View>
            {dayNames.map((_, dayIndex) => {
              const cell = grid[dayIndex]?.[slotIndex];
              if (!cell) {
                return (
                  <View key={`${dayIndex}-${slotIndex}`} style={[styles.tableCell, styles.emptyCell]}>
                    <Text style={styles.cellText}>—</Text>
                  </View>
                );
              }

              if (cell.isBreak) {
                return (
                  <View key={`${dayIndex}-${slotIndex}`} style={[styles.tableCell, styles.breakCell]}>
                    <Text style={styles.breakText}>Break</Text>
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
                  {cell.teacher ? (
                    <>
                      <Text style={styles.cellTeacher}>{cell.teacher}</Text>
                      <Text style={styles.cellSubject}>{cell.subject}</Text>
                    </>
                  ) : (
                    <Text style={styles.cellText}>Free</Text>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const humanizeMinutes = (minutes: number) => {
  const hour24 = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${mins.toString().padStart(2, '0')} ${suffix}`;
};

const buildPdfTemplate = (payload: TimetablePayload) => {
  const { dayNames, slotLabels, grid } = payload;
  const tableRows = slotLabels
    .map((label, slotIndex) => {
      const cells = dayNames
        .map((_, dayIndex) => {
          const cell = grid[dayIndex]?.[slotIndex];
          if (!cell) {
            return '<td>Free</td>';
          }
          if (cell.isBreak) {
            return '<td style="background:#facc15;font-weight:600;text-align:center;">Break</td>';
          }
          if (!cell.teacher) {
            return '<td>Free</td>';
          }
          return `<td><strong>${cell.teacher}</strong><br/><small>${cell.subject}</small></td>`;
        })
        .join('');
      return `<tr><td>${label}</td>${cells}</tr>`;
    })
    .join('');

  return `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; }
          h1 { text-align: center; }
          table { width: 100%; border-collapse: collapse; margin-top: 24px; }
          th, td { border: 1px solid #e5e7eb; padding: 8px; text-align: center; }
          th { background: #2563eb; color: white; }
          td { min-width: 120px; }
        </style>
      </head>
      <body>
        <h1>Weekly Timetable</h1>
        <table>
          <thead>
            <tr>
              <th>Time</th>
              ${dayNames.map((day) => `<th>${day}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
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
