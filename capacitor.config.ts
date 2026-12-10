import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.organizeme.app',
  appName: 'OrganizeMe',
  webDir: 'dist-mobile',
  backgroundColor: '#F0FDFA',
  plugins: { LocalNotifications: { smallIcon: 'ic_stat_organizeme', iconColor: '#0F766E' } },
};
export default config;
