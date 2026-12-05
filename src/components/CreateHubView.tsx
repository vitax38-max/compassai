import { ArrowRight, Code2, Image as ImageIcon, Layers } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export function CreateHubView() {
  const { t, navigateTo } = useWorkspace();

  const studios = [
    {
      id: 'code' as const,
      title: t.nav.code,
      desc: t.home.cards.codeDesc,
      icon: Code2,
      gradient: 'from-[#168BCE] to-[#2ABBD4]',
    },
    {
      id: 'image' as const,
      title: t.nav.image,
      desc: t.home.cards.imageDesc,
      icon: ImageIcon,
      gradient: 'from-[#2ABBD4] to-[#50DDE0]',
    },
    {
      id: 'builder' as const,
      title: t.nav.builder,
      desc: t.home.cards.builderDesc,
      icon: Layers,
      gradient: 'from-[#075B9E] to-[#168BCE]',
    },
  ];

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.nav.create}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t.home.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {studios.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => navigateTo(s.id)}
              className="glass-panel rounded-3xl p-6 text-left flex flex-col justify-between gap-5 hover:-translate-y-0.5 transition-all min-h-[168px]"
            >
              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${s.gradient} text-white flex items-center justify-center shadow-sm`}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-base">{s.title}</h2>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{s.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
