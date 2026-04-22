import { useGame } from '@/game/store';
import ModeSelect from '@/components/setup/ModeSelect';
import Landing from '@/components/setup/Landing';
import SetupPlayers from '@/components/setup/SetupPlayers';
import SetupDM from '@/components/setup/SetupDM';
import SetupCode from '@/components/setup/SetupCode';
import Seating from '@/components/setup/Seating';
import SoloSetup from '@/components/setup/SoloSetup';
import Entering from '@/components/setup/Entering';
import { TavernScene } from '@/components/scene/TavernScene';
import TableHUD from '@/components/scene/TableHUD';
import { AgentOverlay } from '@/components/scene/AgentOverlay';

const Index = () => {
  const phase = useGame((s) => s.phase);

  return (
    <main className="relative h-screen w-screen bg-background overflow-hidden">
      <h1 className="sr-only">The Table — A Voice-Driven 3D Dungeons & Dragons Experience</h1>

      {phase === 'mode-select' && <ModeSelect />}
      {phase === 'landing' && <Landing />}
      {phase === 'setup-players' && <SetupPlayers />}
      {phase === 'setup-dm' && <SetupDM />}
      {phase === 'setup-code' && <SetupCode />}
      {phase === 'seating' && <Seating />}
      {phase === 'solo-setup' && <SoloSetup />}

      {(phase === 'table' || phase === 'entering') && (
        <>
          <TavernScene />
          <TableHUD />
          <AgentOverlay />
        </>
      )}
      {phase === 'entering' && <Entering />}
    </main>
  );
};

export default Index;
