import { Tabs } from 'expo-router';
import { useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppSymbol } from '@/lib/AppSymbol';

const PRIMARY = '#0066cc';

function Icon({ name, active, color }: { name: string; active: boolean; color: string }) {
  return (
    <AppSymbol name={name} color={color} size={22} style={{ opacity: active ? 1 : 0.45 }} />
  );
}

export default function StaffLayout() {
  const isDark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: PRIMARY,
        tabBarInactiveTintColor: isDark ? 'rgba(255,255,255,0.45)' : '#94a3b8',
        tabBarStyle: {
          backgroundColor: isDark ? '#111111' : '#ffffff',
          borderTopColor: isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0',
          borderTopWidth: 1,
          height: 58 + insets.bottom,
          paddingBottom: 6 + insets.bottom,
          paddingTop: 4,
        },
        tabBarLabelStyle: {
          fontSize: 10.5,
          fontWeight: '600',
          marginTop: 1,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => <Icon name="home" active={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="marks"
        options={{
          title: 'Marks',
          tabBarIcon: ({ color, focused }) => <Icon name="marks" active={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: 'Requests',
          tabBarIcon: ({ color, focused }) => <Icon name="requests" active={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => <Icon name="profile" active={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: 'Attendance',
          tabBarIcon: ({ color, focused }) => <Icon name="attendance" active={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="observations"
        options={{
          title: 'Observations',
          href: null,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications',
          href: null,
        }}
      />
      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Approvals',
          href: null,
        }}
      />
      <Tabs.Screen
        name="grade-assessments"
        options={{
          title: 'Grade Assessments',
          href: null,
        }}
      />
      <Tabs.Screen
        name="change-password"
        options={{
          title: 'Change Password',
          href: null,
        }}
      />
      <Tabs.Screen
        name="students"
        options={{
          title: 'Students',
          href: null,
        }}
      />
      <Tabs.Screen
        name="analysis"
        options={{
          title: 'Analysis',
          href: null,
        }}
      />
    </Tabs>
  );
}
