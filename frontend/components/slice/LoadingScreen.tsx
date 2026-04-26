import { CSSProperties, useEffect, useMemo, useState } from "react";
import { AppstoreOutlined } from "@ant-design/icons";
import { useSettingsStore } from "../../stores";
import { InitStatus, InitStep } from "../../types";

interface LoadingScreenProps {
  status: Record<InitStep, InitStatus>;
  isExiting?: boolean;
}

const containerStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  width: "100vw",
  height: "100vh",
  overflow: "hidden",
};

const welcomeMessages = [
  "正在唤醒你的工作台",
  "准备今天的任务与协作",
  "欢迎回来，继续你的节奏",
];

export default function LoadingScreen({
  status,
  isExiting = false,
}: LoadingScreenProps) {
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMessageIndex((current) => (current + 1) % welcomeMessages.length);
    }, 2200);

    return () => window.clearInterval(timer);
  }, []);

  const ambientLabel = useMemo(() => {
    if (Object.values(status).some((item) => item === "error")) {
      return "正在重新组织启动环境";
    }

    return welcomeMessages[messageIndex];
  }, [messageIndex, status]);

  return (
    <div
      style={{
        ...containerStyle,
        opacity: isExiting ? 0 : 1,
        transform: isExiting ? "scale(1.02)" : "scale(1)",
        transition:
          "opacity 360ms ease, transform 460ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <div
        className={`absolute inset-0 ${
          isDarkMode
            ? "bg-[radial-gradient(circle_at_top,#172554_0%,#0f172a_30%,#020617_100%)]"
            : "bg-[radial-gradient(circle_at_top,#f8fbff_0%,#eef4ff_32%,#fff7ed_100%)]"
        }`}
      />

      <div className="absolute inset-0 overflow-hidden">
        <div
          className={`welcome-blob welcome-blob-a ${
            isDarkMode ? "bg-cyan-400/18" : "bg-blue-400/20"
          }`}
        />
        <div
          className={`welcome-blob welcome-blob-b ${
            isDarkMode ? "bg-sky-300/12" : "bg-orange-300/24"
          }`}
        />
        <div
          className={`welcome-blob welcome-blob-c ${
            isDarkMode ? "bg-indigo-300/12" : "bg-cyan-300/20"
          }`}
        />

        <div className="welcome-grid-mask" />

        <div className="welcome-particles">
          {Array.from({ length: 10 }).map((_, index) => (
            <span
              key={index}
              className="welcome-particle"
              style={
                {
                  "--delay": `${index * 0.8}s`,
                  "--left": `${8 + index * 9}%`,
                  "--size": `${index % 3 === 0 ? 10 : 6}px`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      </div>

      <div className="relative z-10 flex h-full items-center justify-center px-6">
        <div
          className={`welcome-shell ${
            isDarkMode
              ? "border-white/10 bg-white/[0.06] text-white shadow-[0_40px_120px_rgba(2,6,23,0.6)]"
              : "border-white/70 bg-white/[0.68] text-slate-950 shadow-[0_40px_120px_rgba(15,23,42,0.12)]"
          }`}
        >
          <div className="welcome-stage">
            <div className="welcome-brand">
              <div
                className={`welcome-mark ${
                  isDarkMode
                    ? "border-white/15 bg-white/10"
                    : "border-slate-200/80 bg-white/90"
                }`}
              >
                <div className="welcome-mark-grid">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div className="welcome-mark-ring" />
              </div>

              <div className="welcome-copy">
                <div className="welcome-chip">
                  <AppstoreOutlined />
                  <span>QiuGe Helper</span>
                </div>
                <h1 className="welcome-title">欢迎使用秋割助手</h1>
                <p
                  className={`welcome-subtitle ${
                    isDarkMode ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {ambientLabel}
                </p>
              </div>
            </div>

            <div className="welcome-surface">
              <div
                className={`welcome-orbit-card ${
                  isDarkMode
                    ? "border-white/10 bg-white/[0.08]"
                    : "border-white/80 bg-white/75"
                }`}
              >
                <div className="welcome-orbit">
                  <div className="welcome-orbit-core" />
                  <span className="welcome-orbit-node welcome-orbit-node-a" />
                  <span className="welcome-orbit-node welcome-orbit-node-b" />
                  <span className="welcome-orbit-node welcome-orbit-node-c" />
                </div>

                <div className="welcome-meter">
                  <span className="welcome-meter-track" />
                  <span className="welcome-meter-glow" />
                </div>
              </div>

              <div className="welcome-pill-row">
                <div
                  className={`welcome-pill ${
                    isDarkMode
                      ? "border-white/10 bg-white/[0.07] text-slate-200"
                      : "border-white/80 bg-white/70 text-slate-600"
                  }`}
                >
                  协作
                </div>
                <div
                  className={`welcome-pill ${
                    isDarkMode
                      ? "border-white/10 bg-white/[0.07] text-slate-200"
                      : "border-white/80 bg-white/70 text-slate-600"
                  }`}
                >
                  模具
                </div>
                <div
                  className={`welcome-pill ${
                    isDarkMode
                      ? "border-white/10 bg-white/[0.07] text-slate-200"
                      : "border-white/80 bg-white/70 text-slate-600"
                  }`}
                >
                  任务
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .welcome-shell {
          position: relative;
          width: min(920px, 100%);
          border-radius: 36px;
          border: 1px solid;
          backdrop-filter: blur(28px);
          overflow: hidden;
        }

        .welcome-shell::before {
          content: "";
          position: absolute;
          inset: 0;
          background:
            linear-gradient(135deg, rgba(255,255,255,0.22), transparent 38%),
            linear-gradient(225deg, rgba(59,130,246,0.12), transparent 52%);
          pointer-events: none;
        }

        .welcome-stage {
          position: relative;
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(320px, 0.9fr);
          gap: 32px;
          min-height: 560px;
          padding: 52px;
        }

        .welcome-copy {
          min-width: 0;
        }

        .welcome-title {
          white-space: nowrap;
          text-wrap: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .welcome-brand {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 28px;
        }

        .welcome-mark {
          position: relative;
          width: 120px;
          height: 120px;
          border-radius: 36px;
          border: 1px solid;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.24),
            0 24px 50px rgba(30,64,175,0.18);
        }

        @media (max-width: 920px) {
          .welcome-stage {
            grid-template-columns: 1fr;
          }

          .welcome-title {
            white-space: normal;
            text-wrap: balance;
          }
        }

        .welcome-mark-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 10px;
          width: 52px;
          height: 52px;
          z-index: 1;
        }

        .welcome-mark-grid span {
          border-radius: 12px;
          background: linear-gradient(135deg, #2f7cff 0%, #6db6ff 100%);
          box-shadow: 0 10px 24px rgba(47,124,255,0.22);
          animation: welcomePulse 2.8s ease-in-out infinite;
        }

        .welcome-mark-grid span:nth-child(2) {
          animation-delay: 0.18s;
        }

        .welcome-mark-grid span:nth-child(3) {
          animation-delay: 0.36s;
        }

        .welcome-mark-grid span:nth-child(4) {
          animation-delay: 0.54s;
        }

        .welcome-mark-ring {
          position: absolute;
          inset: 16px;
          border-radius: 28px;
          border: 1px dashed rgba(96,165,250,0.32);
          animation: welcomeRotate 16s linear infinite;
        }

        .welcome-copy {
          display: flex;
          flex-direction: column;
          gap: 14px;
          max-width: 420px;
        }

        .welcome-chip {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          width: fit-content;
          padding: 8px 14px;
          border-radius: 999px;
          font-size: 12px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #2f7cff;
          background: rgba(255,255,255,0.72);
          border: 1px solid rgba(148,163,184,0.18);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.8);
        }

        .welcome-title {
          margin: 0;
          font-size: clamp(38px, 5vw, 60px);
          line-height: 1.02;
          font-weight: 700;
          letter-spacing: -0.04em;
        }

        .welcome-subtitle {
          margin: 0;
          font-size: 16px;
          line-height: 1.7;
          min-height: 28px;
          transition: opacity 240ms ease;
        }

        .welcome-surface {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: stretch;
          justify-content: center;
          gap: 18px;
        }

        .welcome-orbit-card {
          position: relative;
          border: 1px solid;
          border-radius: 32px;
          min-height: 360px;
          overflow: hidden;
          backdrop-filter: blur(18px);
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.16),
            0 28px 72px rgba(15,23,42,0.14);
        }

        .welcome-orbit-card::before {
          content: "";
          position: absolute;
          inset: 0;
          background:
            radial-gradient(circle at 50% 48%, rgba(59,130,246,0.16), transparent 40%),
            linear-gradient(180deg, rgba(255,255,255,0.16), transparent 40%);
          pointer-events: none;
        }

        .welcome-orbit {
          position: absolute;
          inset: 50%;
          width: 240px;
          height: 240px;
          transform: translate(-50%, -50%);
          border-radius: 999px;
          border: 1px solid rgba(96,165,250,0.18);
          animation: welcomeRotate 20s linear infinite;
        }

        .welcome-orbit::before,
        .welcome-orbit::after {
          content: "";
          position: absolute;
          inset: 26px;
          border-radius: inherit;
          border: 1px solid rgba(148,163,184,0.16);
        }

        .welcome-orbit::after {
          inset: 54px;
          border-style: dashed;
          animation: welcomeRotateReverse 12s linear infinite;
        }

        .welcome-orbit-core {
          position: absolute;
          inset: 50%;
          width: 68px;
          height: 68px;
          transform: translate(-50%, -50%);
          border-radius: 24px;
          background: linear-gradient(135deg, #2f7cff 0%, #90d2ff 100%);
          box-shadow:
            0 22px 52px rgba(47,124,255,0.32),
            inset 0 1px 0 rgba(255,255,255,0.5);
        }

        .welcome-orbit-node {
          position: absolute;
          width: 14px;
          height: 14px;
          border-radius: 999px;
          background: #93c5fd;
          box-shadow: 0 0 0 10px rgba(147,197,253,0.08);
        }

        .welcome-orbit-node-a {
          top: 18px;
          left: 50%;
          transform: translateX(-50%);
        }

        .welcome-orbit-node-b {
          right: 22px;
          bottom: 68px;
        }

        .welcome-orbit-node-c {
          left: 34px;
          bottom: 42px;
          background: #fdba74;
          box-shadow: 0 0 0 10px rgba(251,146,60,0.08);
        }

        .welcome-meter {
          position: absolute;
          left: 32px;
          right: 32px;
          bottom: 28px;
          height: 8px;
          border-radius: 999px;
          overflow: hidden;
          background: rgba(148,163,184,0.16);
        }

        .welcome-meter-track {
          position: absolute;
          inset: 0;
          transform: translateX(-55%);
          border-radius: inherit;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(47,124,255,0.3) 18%,
            rgba(47,124,255,0.95) 50%,
            rgba(103,232,249,0.7) 74%,
            transparent 100%
          );
          animation: welcomeSweep 2.4s ease-in-out infinite;
        }

        .welcome-meter-glow {
          position: absolute;
          inset: -20px auto auto 18%;
          width: 120px;
          height: 48px;
          background: radial-gradient(circle, rgba(125,211,252,0.3), transparent 70%);
          filter: blur(18px);
          animation: welcomeDrift 4s ease-in-out infinite;
        }

        .welcome-pill-row {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
        }

        .welcome-pill {
          padding: 10px 16px;
          border-radius: 999px;
          border: 1px solid;
          backdrop-filter: blur(14px);
          font-size: 13px;
          letter-spacing: 0.06em;
        }

        .welcome-blob {
          position: absolute;
          border-radius: 999px;
          filter: blur(60px);
          opacity: 0.8;
          animation: welcomeFloat 12s ease-in-out infinite;
        }

        .welcome-blob-a {
          width: 320px;
          height: 320px;
          top: -80px;
          left: 8%;
        }

        .welcome-blob-b {
          width: 420px;
          height: 420px;
          top: 12%;
          right: -120px;
          animation-delay: -4s;
        }

        .welcome-blob-c {
          width: 260px;
          height: 260px;
          bottom: -70px;
          left: 30%;
          animation-delay: -7s;
        }

        .welcome-grid-mask {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(148,163,184,0.08) 1px, transparent 1px),
            linear-gradient(90deg, rgba(148,163,184,0.08) 1px, transparent 1px);
          background-size: 42px 42px;
          mask-image: radial-gradient(circle at center, rgba(0,0,0,0.8), transparent 78%);
          opacity: 0.45;
        }

        .welcome-particles {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }

        .welcome-particle {
          position: absolute;
          left: var(--left);
          bottom: -24px;
          width: var(--size);
          height: var(--size);
          border-radius: 999px;
          background: rgba(255,255,255,0.58);
          box-shadow: 0 0 14px rgba(125,211,252,0.4);
          animation: welcomeParticle 10s linear infinite;
          animation-delay: var(--delay);
          opacity: 0;
        }

        @keyframes welcomeRotate {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to { transform: translate(-50%, -50%) rotate(360deg); }
        }

        @keyframes welcomeRotateReverse {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }

        @keyframes welcomeSweep {
          0% { transform: translateX(-60%); }
          50% { transform: translateX(55%); }
          100% { transform: translateX(120%); }
        }

        @keyframes welcomeFloat {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(18px, -24px, 0) scale(1.06); }
        }

        @keyframes welcomeDrift {
          0%, 100% { transform: translateX(-12px); opacity: 0.4; }
          50% { transform: translateX(160px); opacity: 0.8; }
        }

        @keyframes welcomePulse {
          0%, 100% { transform: translateY(0) scale(1); opacity: 0.82; }
          50% { transform: translateY(-3px) scale(1.06); opacity: 1; }
        }

        @keyframes welcomeParticle {
          0% { transform: translate3d(0, 0, 0) scale(0.4); opacity: 0; }
          15% { opacity: 0.7; }
          100% { transform: translate3d(18px, -110vh, 0) scale(1); opacity: 0; }
        }

        @media (max-width: 960px) {
          .welcome-stage {
            grid-template-columns: 1fr;
            gap: 24px;
            min-height: auto;
            padding: 32px 24px;
          }

          .welcome-title {
            font-size: 40px;
          }

          .welcome-orbit-card {
            min-height: 280px;
          }

          .welcome-orbit {
            width: 200px;
            height: 200px;
          }
        }
      `}</style>
    </div>
  );
}
