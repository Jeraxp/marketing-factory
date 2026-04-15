import os
from math import pi
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
from pptx import Presentation
from pptx.util import Inches

ROOT = r"C:\Users\email\Desktop\taskdun_mvp"
PPTX_IN = os.path.join(ROOT, "Taskdun_Pitch_Deck_SIAH.pptx")
PNG_OUT = os.path.join(ROOT, "assets", "taskdun_infografico_slide.png")
PPTX_OUT = os.path.join(ROOT, "Taskdun_Pitch_Deck_SIAH_v2_infografico.pptx")

os.makedirs(os.path.dirname(PNG_OUT), exist_ok=True)

# --- Data from user's React code ---
meses = ["Mês 1", "Mês 2", "Mês 3", "Mês 4", "Mês 5", "Mês 6"]
tradicional = [100, 85, 60, 40, 25, 10]
taskdun = [100, 120, 150, 190, 240, 300]

radar_labels = [
    "Persuasão\n(Cialdini)",
    "Velocidade",
    "Custo\nMarginal",
    "Personalização",
    "Retenção\n(LTV)",
]
mercado = [20, 30, 10, 40, 25]
taskdun_r = [95, 100, 98, 90, 95]

# --- Build infographic as 16:9 high-res image ---
fig = plt.figure(figsize=(16, 9), dpi=240, facecolor="#020617")
fig.patch.set_facecolor("#020617")

# Header
fig.text(0.5, 0.955, "O Problema do Mercado Brasileiro", ha="center", va="center", fontsize=13,
         color="#f87171", fontweight="bold")
fig.text(0.5, 0.915, '"MARKETING COMMODITY" É O CAMINHO PARA O CHURN.', ha="center", va="center",
         fontsize=28, color="white", fontweight="bold")
fig.text(0.5, 0.875,
         "Enquanto o mercado entrega \"mais do mesmo\" com custos humanos explosivos, o cliente abandona o barco por falta de diferenciação.",
         ha="center", va="center", fontsize=12, color="#94a3b8")

# Left chart (line)
ax1 = fig.add_axes([0.06, 0.37, 0.42, 0.42], facecolor="#0f172a")
for spine in ax1.spines.values():
    spine.set_color("#1e293b")
ax1.grid(True, linestyle="--", linewidth=0.7, color="#1e293b", alpha=0.9)
ax1.plot(meses, tradicional, color="#ef4444", linewidth=3, marker="o", markersize=6, label="Agência 'Engodo'")
ax1.plot(meses, taskdun, color="#22d3ee", linewidth=3.5, marker="o", markersize=6, label="Modelo Taskdun")
ax1.set_title("O Abismo da Retenção (Média de Mercado)", color="#fca5a5", fontsize=13, pad=14, fontweight="bold")
ax1.tick_params(axis='x', colors="#94a3b8", labelsize=9)
ax1.tick_params(axis='y', colors="#64748b", labelsize=9)
ax1.set_ylim(0, 320)
ax1.legend(loc="upper right", fontsize=8, facecolor="#0f172a", edgecolor="#334155", labelcolor="#e2e8f0")

fig.text(0.07, 0.335,
         "* O modelo tradicional morre no Mês 4 devido à falta de inovação e fadiga criativa.",
         color="#fca5a5", fontsize=8.5)

# Right chart (radar)
N = len(radar_labels)
angles = [n / float(N) * 2 * pi for n in range(N)]
angles += angles[:1]
mercado_plot = mercado + mercado[:1]
taskdun_plot = taskdun_r + taskdun_r[:1]

ax2 = fig.add_axes([0.54, 0.33, 0.40, 0.48], projection='polar', facecolor="#0f172a")
ax2.set_theta_offset(pi / 2)
ax2.set_theta_direction(-1)
ax2.set_thetagrids(np.degrees(angles[:-1]), radar_labels, color="#94a3b8", fontsize=8.5)
ax2.set_rgrids([20, 40, 60, 80, 100], labels=["", "", "", "", ""], angle=90, color="#334155")
ax2.set_ylim(0, 100)
ax2.grid(color="#334155")
ax2.spines['polar'].set_color('#334155')
ax2.plot(angles, mercado_plot, color="#ef4444", linewidth=2)
ax2.fill(angles, mercado_plot, color="#ef4444", alpha=0.35, label="Mercado")
ax2.plot(angles, taskdun_plot, color="#22d3ee", linewidth=2)
ax2.fill(angles, taskdun_plot, color="#22d3ee", alpha=0.40, label="Taskdun")
ax2.set_title("Taskdun vs. Status Quo", color="#67e8f9", fontsize=13, pad=18, fontweight="bold")
leg = ax2.legend(loc='lower center', bbox_to_anchor=(0.5, -0.22), ncol=2, fontsize=8,
                 facecolor="#0f172a", edgecolor="#334155")
for t in leg.get_texts():
    t.set_color("#e2e8f0")

# Bottom cards
cards = [
    ("O Engodo", "Vender IA como mágica e entregar prompts genéricos.", "#ef4444"),
    ("A Simbiose", "Tecnologia que entende de Neuromarketing e Persuasão real.", "#22d3ee"),
    ("1/50", "Entregamos em minutos o que o mercado leva 15 dias.", "#e2e8f0"),
]

x_positions = [0.08, 0.37, 0.66]
for i, (title, desc, color) in enumerate(cards):
    x = x_positions[i]
    y = 0.07
    w = 0.26
    h = 0.18
    patch = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.01,rounding_size=0.015",
                           transform=fig.transFigure, facecolor="#0f172a", edgecolor="#1f2937", linewidth=1.0)
    fig.patches.append(patch)

    fig.text(x + w/2, y + 0.12, title, ha="center", va="center", fontsize=14,
             color=color, fontweight="bold")
    fig.text(x + w/2, y + 0.06, desc, ha="center", va="center", fontsize=8.8,
             color="#94a3b8", wrap=True)

fig.savefig(PNG_OUT, dpi=240, facecolor=fig.get_facecolor(), bbox_inches='tight', pad_inches=0.12)
plt.close(fig)

# --- Insert into PPTX as a new slide ---
if not os.path.exists(PPTX_IN):
    raise FileNotFoundError(f"Arquivo PPTX não encontrado: {PPTX_IN}")

prs = Presentation(PPTX_IN)
blank = prs.slide_layouts[1] if len(prs.slide_layouts) > 1 else prs.slide_layouts[0]
slide = prs.slides.add_slide(blank)
slide.shapes.add_picture(PNG_OUT, Inches(0), Inches(0), width=prs.slide_width, height=prs.slide_height)

prs.save(PPTX_OUT)

print("PNG:", PNG_OUT)
print("PPTX:", PPTX_OUT)
print("Slides:", len(prs.slides))
