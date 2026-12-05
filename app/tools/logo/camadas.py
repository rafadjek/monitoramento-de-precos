# Gera as camadas do logo animado (public/logo/*.webp) a partir da imagem original e das máscaras do sam.py.
# Uso: python camadas.py ../../public/logo-carrinhos.webp ../../public/logo <pasta_das_mascaras>
import sys
import numpy as np, cv2
from PIL import Image
src, out, pasta = sys.argv[1], sys.argv[2], sys.argv[3]
im = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
H, W = im.shape[:2]
A = im[..., 3] / 255
yy, xx = np.mgrid[0:H, 0:W]
def m(p):
    k = (cv2.imread(p, 0) > 127).astype(np.uint8)
    return cv2.dilate(k, np.ones((5, 5), np.uint8))
esq, dir_ = m(f'{pasta}/mask-esq.png'), m(f'{pasta}/mask-dir.png')
vis = A > 0.04
esq = np.maximum(esq, (vis & (xx < 440) & (dir_ == 0)).astype(np.uint8))           # rastro de velocidade
# moedas: tons dourados claros na faixa de baixo do meio
hsv = cv2.cvtColor(im[..., :3].astype(np.uint8), cv2.COLOR_RGB2HSV)
moeda = ((hsv[..., 0] >= 12) & (hsv[..., 0] <= 32) & (hsv[..., 1] > 90) & (hsv[..., 2] > 150) & (xx > 930) & (xx < 1235) & (yy > 700) & (yy < 925)).astype(np.uint8)
moeda = cv2.morphologyEx(moeda, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(moeda)
keep = np.zeros_like(moeda)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 250: keep[lab == i] = 1
moeda = cv2.dilate(keep, np.ones((5, 5), np.uint8)) & (esq == 0) & (dir_ == 0)
def soft(k):  # borda macia de 1-2 px
    return cv2.GaussianBlur(k.astype(np.float32), (5, 5), 1.0)
# grade da frente do carrinho esquerdo (cinza, sem cor) que o SAM deixou na explosão: vai com o carrinho
hsv1 = cv2.cvtColor(im[..., :3].astype(np.uint8), cv2.COLOR_RGB2HSV)
grade = (vis & (xx > 820) & (xx < 1000) & (yy > 380) & (yy < 720) & (hsv1[..., 1] < 70) & (hsv1[..., 2] > 120)).astype(np.uint8)
esq = np.maximum(esq, cv2.dilate(grade, np.ones((3, 3), np.uint8)) & (dir_ == 0))
E, D, M = soft(esq), soft(dir_), soft(moeda)
# fogo e fumaça à direita: rampa larga (sem borda reta), o que fica à esquerda dela continua na explosão
rampa = np.clip((xx - 1300) / 140, 0, 1) * (1 - E)
D = np.maximum(D, rampa)
cart = np.clip(E + D, 0, 1)
# explosão: o resto (os buracos ficam atrás dos carrinhos no choque)
boom_rgb = im[..., :3]
centro = ((xx > 700) & (xx < 1400)).astype(np.float32)
luz = np.clip((im[..., :3].max(axis=2) - 120) / 90, 0, 1) ** 1.5  # fumaça escura fica só no desenho final
boom_a = A * luz * (1 - np.maximum(cart, M)) * cv2.GaussianBlur(centro, (0, 0), 25)
def save(rgb, alpha, name, w=560):
    rgba = np.dstack([rgb.astype(np.uint8), (np.clip(alpha, 0, 1) * 255).astype(np.uint8)])
    img = Image.fromarray(rgba, 'RGBA')
    img = img.resize((w, round(H * w / W)), Image.LANCZOS)
    img.save(f'{out}/{name}.webp', quality=86, method=6)
rgb = im[..., :3]
save(rgb, A * E, 'esq'); save(rgb, A * D, 'dir'); save(rgb, A * M, 'moedas')
save(boom_rgb, boom_a, 'boom'); save(rgb, A, 'final')
print('ok', W, H)
