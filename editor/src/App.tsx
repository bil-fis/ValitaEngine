import { useConfig } from './config';
import Onboarding from './components/Onboarding';
import Chrome from './components/Chrome';
import Workspace from './components/Workspace';

export default function App() {
  const onboarded = useConfig((s) => s.onboarded);
  if (!onboarded) return <Onboarding />;
  return <Chrome><Workspace /></Chrome>;
}
