'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Home, Snowflake } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'

const INACTIVITY_REENABLE_MS = 5 * 60 * 1000 // 5 minutos sin uso

type CharacterRole = 'sled_puller' | 'acrobat' | 'speed' | 'playful' | 'kite_flyer'
type CharacterAction = 'glide' | 'crouch' | 'jump' | 'spin' | 'brake' | 'throw'

interface WinterCharacter {
  id: number
  role: CharacterRole
  x: number
  y: number
  vx: number
  vy: number
  targetX: number
  targetY: number
  facing: 1 | -1
  stridePhase: number
  scarfWave: number
  action: CharacterAction
  actionTimer: number
  actionCooldown: number
  jumpHeight: number
  jumpDuration: number
  spinAngle: number
  lastTrailX: number
  lastTrailY: number
  kitePhase?: number
  kiteColors?: [string, string, string, string]
  // Colores del atuendo
  coatColor: string
  coatShade: string
  hatColor: string
  hatTrim: string
  scarfColor: string
  pantsColor: string
  skinColor: string
}

interface SparkleParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  life: number
  color: string
}

interface SantaCrewState {
  orbitAngle: number
  x: number
  y: number
  facing: 1 | -1
  tilt: number
  gallopPhase: number
  sparkles: SparkleParticle[]
}

interface SledState {
  x: number
  y: number
  angle: number
  lastX: number
  lastY: number
  passengerScarfWave: number
}

interface BladeTrack {
  x1: number
  y1: number
  x2: number
  y2: number
  alpha: number
  width: number
  dualGap: number
}

interface IceShaving {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  life: number
}

interface Snowball {
  startX: number
  startY: number
  endX: number
  endY: number
  progress: number
  duration: number
}

interface SnowFlake {
  x: number
  y: number
  r: number
  vy: number
  vx: number
  alpha: number
  wobble: number
}

function drawBranchingFrost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  depth: number,
  strokeStyle: string
) {
  if (depth <= 0 || length < 3) return
  const endX = x + Math.cos(angle) * length
  const endY = y + Math.sin(angle) * length

  ctx.save()
  ctx.strokeStyle = strokeStyle
  ctx.lineWidth = Math.max(0.45, depth * 0.34)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(endX, endY)
  ctx.stroke()
  ctx.restore()

  const subCount = depth >= 3 ? 3 : 2
  for (let i = 1; i <= subCount; i++) {
    const t = i / (subCount + 0.35)
    const bx = x + (endX - x) * t
    const by = y + (endY - y) * t
    const branchLen = length * (0.58 - i * 0.09)
    drawBranchingFrost(ctx, bx, by, angle + 0.56, branchLen, depth - 1, strokeStyle)
    drawBranchingFrost(ctx, bx, by, angle - 0.56, branchLen, depth - 1, strokeStyle)
  }

  if (depth > 1) {
    drawBranchingFrost(
      ctx,
      endX,
      endY,
      angle + (depth % 2 === 0 ? 0.14 : -0.14),
      length * 0.62,
      depth - 1,
      strokeStyle
    )
  }
}

function drawJaggedCrack(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  isDark: boolean,
  alpha = 0.72
) {
  if (points.length < 2) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // Sombra sutil de profundidad en la grieta
  ctx.strokeStyle = isDark
    ? `rgba(7, 25, 45, ${alpha * 0.55})`
    : `rgba(56, 132, 184, ${alpha * 0.3})`
  ctx.lineWidth = 2.1
  ctx.beginPath()
  ctx.moveTo(points[0][0] + 0.7, points[0][1] + 0.9)
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0] + 0.7, points[i][1] + 0.9)
  }
  ctx.stroke()

  // Filo blanco cristalino de la fractura
  ctx.strokeStyle = isDark
    ? `rgba(224, 242, 254, ${alpha * 0.78})`
    : `rgba(255, 255, 255, ${Math.min(0.95, alpha * 1.15)})`
  ctx.lineWidth = 1.15
  ctx.beginPath()
  ctx.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1])
  }
  ctx.stroke()
  ctx.restore()
}

function buildStaticFrostLayer(
  frostCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  dpr: number,
  isDark: boolean
) {
  frostCanvas.width = Math.floor(width * dpr)
  frostCanvas.height = Math.floor(height * dpr)
  const fctx = frostCanvas.getContext('2d')
  if (!fctx) return
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  fctx.clearRect(0, 0, width, height)

  const frostColorMain = isDark ? 'rgba(224, 242, 254, 0.32)' : 'rgba(186, 230, 253, 0.65)'
  const frostColorSoft = isDark ? 'rgba(186, 230, 253, 0.22)' : 'rgba(255, 255, 255, 0.75)'

  // Cristales dendríticos orgánicos en las 4 esquinas (más densos arriba a la derecha)
  drawBranchingFrost(fctx, width - 4, 8, Math.PI * 0.84, 48, 4, frostColorMain)
  drawBranchingFrost(fctx, width - 2, 34, Math.PI * 0.94, 42, 4, frostColorSoft)
  drawBranchingFrost(fctx, width - 26, 2, Math.PI * 0.65, 38, 3, frostColorMain)

  drawBranchingFrost(fctx, 4, 10, 0.36, 36, 3, frostColorSoft)
  drawBranchingFrost(fctx, 18, 2, 1.15, 28, 3, frostColorMain)

  drawBranchingFrost(fctx, 6, height - 8, -0.45, 38, 3, frostColorMain)
  drawBranchingFrost(fctx, width - 6, height - 8, -Math.PI * 0.8, 34, 3, frostColorSoft)

  // Grietas finas realistas cruzando los bordes de la tarjeta helada
  drawJaggedCrack(
    fctx,
    [
      [0, 126],
      [28, 134],
      [54, 131],
      [88, 144],
      [112, 142],
    ],
    isDark,
    0.72
  )
  drawJaggedCrack(
    fctx,
    [
      [54, 131],
      [68, 118],
      [80, 116],
    ],
    isDark,
    0.45
  )
  drawJaggedCrack(
    fctx,
    [
      [width * 0.62, 0],
      [width * 0.65, 26],
      [width * 0.63, 48],
      [width * 0.68, 72],
    ],
    isDark,
    0.66
  )
  drawJaggedCrack(
    fctx,
    [
      [width, 64],
      [width - 36, 86],
      [width - 62, 92],
      [width - 84, 110],
    ],
    isDark,
    0.75
  )
  drawJaggedCrack(
    fctx,
    [
      [width * 0.24, height],
      [width * 0.28, height - 34],
      [width * 0.25, height - 58],
    ],
    isDark,
    0.62
  )
  drawJaggedCrack(
    fctx,
    [
      [width, height - 92],
      [width - 34, height - 76],
      [width - 64, height - 82],
    ],
    isDark,
    0.58
  )
}

function drawRealisticSkater(
  ctx: CanvasRenderingContext2D,
  ch: WinterCharacter,
  isDark: boolean,
  isReflection = false
) {
  const groundY = ch.y
  const bodyY = ch.y - ch.jumpHeight

  // Sombra real sobre el hielo (se encoge al saltar)
  if (!isReflection) {
    const shadowScale = Math.max(0.45, 1 - ch.jumpHeight / 28)
    ctx.save()
    ctx.fillStyle = isDark ? 'rgba(2, 8, 20, 0.48)' : 'rgba(15, 45, 78, 0.2)'
    ctx.beginPath()
    ctx.ellipse(ch.x, groundY + 1.5, 8.5 * shadowScale, 2.8 * shadowScale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  if (isReflection) {
    ctx.globalAlpha = isDark ? 0.22 : 0.14
    ctx.translate(ch.x, groundY + 2 + ch.jumpHeight * 0.35)
    ctx.scale(ch.facing * (ch.action === 'spin' ? Math.cos(ch.spinAngle) || 0.28 : 1), -0.45)
  } else {
    const lean =
      ch.action === 'brake'
        ? -0.22 * ch.facing
        : ch.action === 'crouch'
          ? 0.16 * ch.facing
          : Math.max(-0.16, Math.min(0.16, ch.vx * 0.0022))
    const spinScaleX = ch.action === 'spin' ? Math.cos(ch.spinAngle) : 1
    const finalScaleX =
      Math.abs(spinScaleX) < 0.22 ? (spinScaleX >= 0 ? 0.22 : -0.22) : spinScaleX

    ctx.translate(ch.x, bodyY)
    ctx.rotate(lean)
    ctx.scale(ch.facing * finalScaleX, 1)
  }

  const crouchOffset = ch.action === 'crouch' ? 2.5 : 0
  const stride =
    ch.action === 'spin' || ch.action === 'brake' ? 0 : Math.sin(ch.stridePhase) * 3.6
  const armSwing =
    ch.action === 'spin'
      ? -8
      : ch.action === 'brake'
        ? -5
        : Math.cos(ch.stridePhase) * 3.2
  const outline = '#0F172A'

  // Patín y pierna trasera
  ctx.lineWidth = 1.1
  ctx.strokeStyle = outline
  ctx.fillStyle = ch.pantsColor
  ctx.beginPath()
  ctx.roundRect(-4.5 - stride * 0.5, -9 + crouchOffset, 3.6, 6.5 - crouchOffset * 0.4, 1.5)
  ctx.fill()
  ctx.stroke()

  // Bota + cuchilla trasera
  ctx.fillStyle = '#1E293B'
  ctx.beginPath()
  ctx.roundRect(-5 - stride * 0.5, -3.5, 4.6, 2.5, 1)
  ctx.fill()
  ctx.strokeStyle = '#E2E8F0'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-5.8 - stride * 0.5, -0.5)
  ctx.lineTo(0.2 - stride * 0.5, -0.5)
  ctx.stroke()

  // Patín y pierna delantera
  ctx.strokeStyle = outline
  ctx.lineWidth = 1.1
  ctx.fillStyle = ch.pantsColor
  ctx.beginPath()
  ctx.roundRect(0.6 + stride * 0.5, -9 + crouchOffset, 3.8, 6.5 - crouchOffset * 0.4, 1.5)
  ctx.fill()
  ctx.stroke()

  // Bota + cuchilla delantera
  ctx.fillStyle = '#1E293B'
  ctx.beginPath()
  ctx.roundRect(0.4 + stride * 0.5, -3.5, 5, 2.6, 1)
  ctx.fill()
  ctx.strokeStyle = '#F8FAFC'
  ctx.lineWidth = 1.25
  ctx.beginPath()
  ctx.moveTo(-0.3 + stride * 0.5, -0.4)
  ctx.lineTo(6.2 + stride * 0.5, -0.4)
  ctx.stroke()

  // Cola de bufanda ondeando atrás
  const waveY = Math.sin(ch.scarfWave) * 2.2
  ctx.fillStyle = ch.scarfColor
  ctx.strokeStyle = outline
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(-3, -17 + crouchOffset)
  ctx.quadraticCurveTo(-9, -18 + waveY + crouchOffset, -13, -14.5 + waveY + crouchOffset)
  ctx.lineTo(-11.5, -12 + waveY + crouchOffset)
  ctx.quadraticCurveTo(-7.5, -15 + crouchOffset, -3, -14.5 + crouchOffset)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Brazo trasero
  ctx.fillStyle = ch.coatShade
  ctx.strokeStyle = outline
  ctx.beginPath()
  ctx.roundRect(-6.5 - armSwing * 0.35, -16.5 + crouchOffset, 3.5, 7, 1.6)
  ctx.fill()
  ctx.stroke()

  // Abrigo invernal (con sombreado y borde)
  ctx.fillStyle = ch.coatColor
  ctx.beginPath()
  ctx.roundRect(-5.5, -18 + crouchOffset, 11, 10.5, 3.5)
  ctx.fill()
  ctx.stroke()

  // Franja o cremallera del abrigo
  ctx.fillStyle = ch.coatShade
  ctx.fillRect(0.5, -17.5 + crouchOffset, 1.8, 9.5)

  // Cuello de bufanda
  ctx.fillStyle = ch.scarfColor
  ctx.beginPath()
  ctx.roundRect(-4.8, -19 + crouchOffset, 9.6, 3.2, 1.4)
  ctx.fill()
  ctx.stroke()

  // Cabeza
  ctx.fillStyle = ch.skinColor
  ctx.beginPath()
  ctx.arc(0.4, -22.5 + crouchOffset, 4.7, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Mejilla sonrosada y ojo expresivo
  ctx.fillStyle = 'rgba(244, 114, 182, 0.48)'
  ctx.beginPath()
  ctx.arc(2.5, -21.5 + crouchOffset, 1.15, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#0F172A'
  ctx.beginPath()
  ctx.arc(2.6, -23.1 + crouchOffset, 0.85, 0, Math.PI * 2)
  ctx.fill()

  // Gorro tejido + pompón
  ctx.fillStyle = ch.hatColor
  ctx.beginPath()
  ctx.arc(0, -24.5 + crouchOffset, 4.9, Math.PI, Math.PI * 2)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Borde peludo/tejido del gorro
  ctx.fillStyle = ch.hatTrim
  ctx.beginPath()
  ctx.roundRect(-5.2, -25.4 + crouchOffset, 10.4, 2.3, 1.1)
  ctx.fill()
  ctx.stroke()

  // Pompón superior
  ctx.fillStyle = ch.hatTrim
  ctx.beginPath()
  ctx.arc(-0.6, -29.8 + crouchOffset, 2.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Brazo delantero + manopla
  ctx.save()
  ctx.translate(2.5, -16 + crouchOffset)
  ctx.rotate((armSwing * 0.14) - (ch.action === 'throw' ? 0.8 : 0))
  ctx.fillStyle = ch.coatColor
  ctx.strokeStyle = outline
  ctx.beginPath()
  ctx.roundRect(-1.4, 0, 3.3, 6.8, 1.5)
  ctx.fill()
  ctx.stroke()
  // Manopla cálida
  ctx.fillStyle = ch.scarfColor
  ctx.beginPath()
  ctx.arc(0.3, 7, 1.65, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  ctx.restore()

  // Arcos luminosos de pirueta alrededor del patinador
  if (!isReflection && ch.action === 'spin') {
    ctx.save()
    const pulse = 0.55 + 0.35 * Math.sin(ch.spinAngle * 0.5)
    ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`
    ctx.lineWidth = 1.6
    ctx.setLineDash([5, 3])
    ctx.beginPath()
    ctx.ellipse(ch.x, bodyY - 14, 15, 5, -0.16, 0, Math.PI * 1.65)
    ctx.stroke()
    ctx.strokeStyle = `rgba(224, 242, 254, ${pulse})`
    ctx.beginPath()
    ctx.ellipse(ch.x, bodyY - 5, 17, 5.5, 0.12, Math.PI * 0.25, Math.PI * 1.85)
    ctx.stroke()
    ctx.restore()
  }
}

function drawWoodenSledWithPassenger(
  ctx: CanvasRenderingContext2D,
  sled: SledState,
  puller: WinterCharacter,
  isDark: boolean,
  isReflection = false
) {
  const facing = puller.facing

  // Cuerda que une al patinador delantero con el trineo
  if (!isReflection) {
    ctx.save()
    ctx.strokeStyle = isDark ? 'rgba(226, 232, 240, 0.72)' : 'rgba(71, 85, 105, 0.75)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(puller.x - facing * 4, puller.y - puller.jumpHeight - 10)
    ctx.quadraticCurveTo(
      (puller.x + sled.x) / 2,
      sled.y - 5,
      sled.x + facing * 15,
      sled.y - 5
    )
    ctx.stroke()

    // Sombra del trineo sobre el hielo
    ctx.fillStyle = isDark ? 'rgba(2, 8, 20, 0.45)' : 'rgba(15, 45, 78, 0.2)'
    ctx.beginPath()
    ctx.ellipse(sled.x, sled.y + 1.8, 19, 4, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  if (isReflection) {
    ctx.globalAlpha = isDark ? 0.18 : 0.12
    ctx.translate(sled.x, sled.y + 2.5)
    ctx.scale(facing, -0.4)
  } else {
    ctx.translate(sled.x, sled.y)
    ctx.rotate(sled.angle * 0.35)
    ctx.scale(facing, 1)
  }

  const outline = '#0F172A'

  // Patines metálicos curvos del trineo
  ctx.strokeStyle = '#E2E8F0'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-16, -0.5)
  ctx.lineTo(13, -0.5)
  ctx.quadraticCurveTo(19, -0.5, 19.5, -5.5)
  ctx.stroke()

  // Soportes del trineo
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-10, -1)
  ctx.lineTo(-10, -5)
  ctx.moveTo(8, -1)
  ctx.lineTo(8, -5)
  ctx.stroke()

  // Tabla de madera cálida
  ctx.fillStyle = '#B45309'
  ctx.strokeStyle = outline
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(-16.5, -7.2, 31, 3, 1.4)
  ctx.fill()
  ctx.stroke()

  // Respaldo y barandilla roja navideña/invernal
  ctx.fillStyle = '#DC2626'
  ctx.beginPath()
  ctx.roundRect(-16, -13.5, 4, 6.5, 1.5)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(-14, -9.8, 25, 2.8, 1.2)
  ctx.fill()
  ctx.stroke()

  // Pasajero sentado cómodamente en el trineo
  const wave = Math.sin(sled.passengerScarfWave) * 2
  // Bufanda ondeante del pasajero
  ctx.fillStyle = '#FACC15'
  ctx.beginPath()
  ctx.moveTo(-5, -16)
  ctx.quadraticCurveTo(-12, -17 + wave, -17, -14 + wave)
  ctx.lineTo(-15.5, -11.8 + wave)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Cuerpo abrigado del pasajero
  ctx.fillStyle = '#0EA5E9'
  ctx.beginPath()
  ctx.roundRect(-7, -16.5, 10.5, 8, 3)
  ctx.fill()
  ctx.stroke()

  // Piernas/botas hacia adelante
  ctx.fillStyle = '#1E293B'
  ctx.beginPath()
  ctx.roundRect(1.5, -10.5, 8, 3.2, 1.3)
  ctx.fill()
  ctx.stroke()

  // Cabeza del pasajero
  ctx.fillStyle = '#F4C7A1'
  ctx.beginPath()
  ctx.arc(-1.5, -20, 4.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Ojo feliz
  ctx.fillStyle = '#0F172A'
  ctx.beginPath()
  ctx.arc(0.4, -20.5, 0.8, 0, Math.PI * 2)
  ctx.fill()

  // Gorro rojo con pompón blanco
  ctx.fillStyle = '#DC2626'
  ctx.beginPath()
  ctx.arc(-1.8, -21.8, 4.4, Math.PI, Math.PI * 2)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#F8FAFC'
  ctx.beginPath()
  ctx.roundRect(-6.4, -22.5, 9.2, 2.1, 1)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(-2.5, -26.5, 1.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.restore()
}

function drawKiteAndString(
  ctx: CanvasRenderingContext2D,
  ch: WinterCharacter,
  isDark: boolean
) {
  if (ch.role !== 'kite_flyer' || !ch.kiteColors) return
  const phase = ch.kitePhase ?? 0
  const handX = ch.x + ch.facing * 4
  const handY = ch.y - ch.jumpHeight - 16
  const kiteX = ch.x - ch.facing * 26 + Math.sin(phase * 1.15) * 9
  const kiteY = ch.y - ch.jumpHeight - 62 + Math.cos(phase * 1.4) * 6
  const kiteTilt = -ch.facing * 0.24 + Math.sin(phase * 0.9) * 0.12

  // Cuerda tensa con ligera curvatura al viento
  ctx.save()
  ctx.strokeStyle = isDark ? 'rgba(226, 232, 240, 0.72)' : 'rgba(51, 65, 85, 0.68)'
  ctx.lineWidth = 0.95
  ctx.beginPath()
  ctx.moveTo(handX, handY)
  ctx.quadraticCurveTo(
    (handX + kiteX) * 0.5 + ch.facing * 6,
    (handY + kiteY) * 0.5 + 9,
    kiteX,
    kiteY + 4
  )
  ctx.stroke()

  // Cola ondulante de la cometa con moños
  const tailPts: Array<[number, number]> = []
  for (let i = 0; i <= 5; i++) {
    const t = i / 5
    const tx = kiteX - ch.facing * (t * 20) + Math.sin(phase * 3 + i * 0.9) * (2.5 + t * 3.5)
    const ty = kiteY + 11 + t * 22
    tailPts.push([tx, ty])
  }
  ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.8)' : 'rgba(30, 41, 59, 0.75)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(kiteX, kiteY + 11)
  for (const [tx, ty] of tailPts) {
    ctx.lineTo(tx, ty)
  }
  ctx.stroke()

  for (let i = 1; i < tailPts.length; i += 2) {
    const [bx, by] = tailPts[i]!
    ctx.fillStyle = ch.kiteColors[i % 4]!
    ctx.beginPath()
    ctx.moveTo(bx - 2.4, by - 1.5)
    ctx.lineTo(bx + 2.4, by + 1.5)
    ctx.lineTo(bx + 2.4, by - 1.5)
    ctx.lineTo(bx - 2.4, by + 1.5)
    ctx.closePath()
    ctx.fill()
  }

  // Cometa romboidal de 4 paneles coloridos
  ctx.translate(kiteX, kiteY)
  ctx.rotate(kiteTilt)

  const top = -12
  const bottom = 12
  const side = 9.5
  const panels: Array<{ pts: Array<[number, number]>; color: string }> = [
    { pts: [[0, 0], [0, top], [-side, 0]], color: ch.kiteColors[0] },
    { pts: [[0, 0], [0, top], [side, 0]], color: ch.kiteColors[1] },
    { pts: [[0, 0], [side, 0], [0, bottom]], color: ch.kiteColors[2] },
    { pts: [[0, 0], [-side, 0], [0, bottom]], color: ch.kiteColors[3] },
  ]
  for (const p of panels) {
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.moveTo(p.pts[0]![0], p.pts[0]![1])
    ctx.lineTo(p.pts[1]![0], p.pts[1]![1])
    ctx.lineTo(p.pts[2]![0], p.pts[2]![1])
    ctx.closePath()
    ctx.fill()
  }

  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(0, top)
  ctx.lineTo(side, 0)
  ctx.lineTo(0, bottom)
  ctx.lineTo(-side, 0)
  ctx.closePath()
  ctx.stroke()

  // Varillas cruzadas de madera
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)'
  ctx.lineWidth = 0.85
  ctx.beginPath()
  ctx.moveTo(0, top)
  ctx.lineTo(0, bottom)
  ctx.moveTo(-side, 0)
  ctx.lineTo(side, 0)
  ctx.stroke()

  ctx.restore()
}

function drawSantaAndReindeer(
  ctx: CanvasRenderingContext2D,
  santa: SantaCrewState,
  isDark: boolean
) {
  // Estela mágica de chispas doradas y celestes
  for (const sp of santa.sparkles) {
    ctx.save()
    ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 1.4))
    ctx.fillStyle = sp.color
    ctx.beginPath()
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  ctx.translate(santa.x, santa.y)
  ctx.rotate(santa.tilt * santa.facing)
  ctx.scale(santa.facing, 1)

  const outline = '#0F172A'

  // Sombra sutil debajo de la caravana voladora
  ctx.save()
  ctx.fillStyle = isDark ? 'rgba(2, 6, 23, 0.35)' : 'rgba(15, 45, 78, 0.14)'
  ctx.beginPath()
  ctx.ellipse(26, 20, 56, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Riendas doradas hacia los 3 renos
  ctx.strokeStyle = '#FACC15'
  ctx.lineWidth = 1.15
  ctx.beginPath()
  ctx.moveTo(10, -14)
  ctx.quadraticCurveTo(38, -9, 68, -10)
  ctx.moveTo(10, -12)
  ctx.quadraticCurveTo(54, -7, 94, -10)
  ctx.stroke()

  // 3 Renos en formación (el líder lleva nariz roja brillante)
  const reindeerOffsets = [
    { x: 44, y: 1, phaseOffset: 0, isRudolph: false },
    { x: 70, y: -1, phaseOffset: 1.4, isRudolph: false },
    { x: 96, y: -3, phaseOffset: 2.7, isRudolph: true },
  ]

  for (const r of reindeerOffsets) {
    const legSwing = Math.sin(santa.gallopPhase + r.phaseOffset) * 5.2
    const bob = Math.cos(santa.gallopPhase + r.phaseOffset) * 1.4

    ctx.save()
    ctx.translate(r.x, r.y + bob)

    // Patas galopando
    ctx.strokeStyle = '#78350F'
    ctx.lineWidth = 2.1
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-6, 1)
    ctx.lineTo(-9 - legSwing, 9)
    ctx.moveTo(-3, 1)
    ctx.lineTo(-2 + legSwing * 0.7, 9)
    ctx.moveTo(5, 1)
    ctx.lineTo(7 + legSwing, 9)
    ctx.moveTo(7, 1)
    ctx.lineTo(4 - legSwing * 0.7, 9)
    ctx.stroke()

    // Cuerpo del reno
    ctx.fillStyle = '#92400E'
    ctx.strokeStyle = outline
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.ellipse(0, -2, 9.5, 4.8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Pecho claro + collar rojo con cascabel dorado
    ctx.fillStyle = '#FDE68A'
    ctx.beginPath()
    ctx.ellipse(6.5, -2.5, 3.3, 2.8, -0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#DC2626'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(4.5, -6.5)
    ctx.lineTo(7.5, -0.5)
    ctx.stroke()
    ctx.fillStyle = '#FACC15'
    ctx.beginPath()
    ctx.arc(8, -1.5, 1.4, 0, Math.PI * 2)
    ctx.fill()

    // Cuello y cabeza
    ctx.fillStyle = '#92400E'
    ctx.strokeStyle = outline
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.ellipse(9.5, -7.5, 4.4, 3.1, -0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Astas ramificadas
    ctx.strokeStyle = '#D97706'
    ctx.lineWidth = 1.25
    ctx.beginPath()
    ctx.moveTo(8, -10)
    ctx.lineTo(6.5, -16)
    ctx.lineTo(3.5, -18.5)
    ctx.moveTo(6.5, -14.5)
    ctx.lineTo(10, -17.5)
    ctx.stroke()

    // Ojo y nariz (roja luminosa si es Rodolfo)
    ctx.fillStyle = '#0F172A'
    ctx.beginPath()
    ctx.arc(10.6, -8.3, 0.75, 0, Math.PI * 2)
    ctx.fill()

    if (r.isRudolph) {
      ctx.save()
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)'
      ctx.beginPath()
      ctx.arc(14.2, -7.3, 4.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#EF4444'
      ctx.beginPath()
      ctx.arc(14.2, -7.3, 1.65, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    } else {
      ctx.fillStyle = '#451A03'
      ctx.beginPath()
      ctx.arc(13.8, -7.3, 1.15, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.restore()
  }

  // Trineo de Santa Claus (patines dorados + carrocería roja navideña)
  ctx.strokeStyle = '#FACC15'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-22, 7)
  ctx.lineTo(15, 7)
  ctx.quadraticCurveTo(23, 7, 23, 1)
  ctx.stroke()

  ctx.strokeStyle = '#CA8A04'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-13, 6.5)
  ctx.lineTo(-13, 2)
  ctx.moveTo(9, 6.5)
  ctx.lineTo(9, 2)
  ctx.stroke()

  // Saco de regalos en la parte trasera
  ctx.fillStyle = '#B45309'
  ctx.strokeStyle = outline
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse(-13, -7, 7.5, 7, -0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  // Cajas de regalo asomando
  ctx.fillStyle = '#22C55E'
  ctx.fillRect(-17, -14, 5, 5)
  ctx.strokeRect(-17, -14, 5, 5)
  ctx.fillStyle = '#38BDF8'
  ctx.fillRect(-12, -15, 4.5, 4.5)
  ctx.strokeRect(-12, -15, 4.5, 4.5)

  // Cuerpo del trineo rojo con borde dorado
  ctx.fillStyle = '#DC2626'
  ctx.strokeStyle = outline
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-21, -7)
  ctx.quadraticCurveTo(-20, 3, -10, 3)
  ctx.lineTo(14, 3)
  ctx.quadraticCurveTo(21, 3, 20, -4)
  ctx.quadraticCurveTo(14, -7, 9, -4)
  ctx.lineTo(-8, -4)
  ctx.quadraticCurveTo(-15, -10, -21, -7)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.strokeStyle = '#FDE047'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(-18, -5.5)
  ctx.quadraticCurveTo(-12, -1.5, 17, -1.5)
  ctx.stroke()

  // Santa Claus sentado
  // Abrigo rojo + cinturón negro
  ctx.fillStyle = '#EF4444'
  ctx.strokeStyle = outline
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(-5, -17, 13, 12, 4)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#0F172A'
  ctx.fillRect(-5, -9, 13, 2.3)
  ctx.fillStyle = '#FACC15'
  ctx.fillRect(1, -9.2, 3.2, 2.7)

  // Cabeza y mejillas de Santa
  ctx.fillStyle = '#F5CBA7'
  ctx.beginPath()
  ctx.arc(1.5, -21, 4.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Barba blanca esponjosa
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.arc(2.5, -18.2, 4.4, 0, Math.PI)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Ojo alegre
  ctx.fillStyle = '#0F172A'
  ctx.beginPath()
  ctx.arc(3.4, -21.8, 0.85, 0, Math.PI * 2)
  ctx.fill()

  // Gorro de Santa con borde blanco y pompón
  ctx.fillStyle = '#DC2626'
  ctx.beginPath()
  ctx.moveTo(-3.5, -23)
  ctx.quadraticCurveTo(1, -31, 6.5, -25)
  ctx.lineTo(-5.5, -27)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.roundRect(-4, -24.2, 10.6, 2.4, 1.2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(-6, -27, 1.9, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Brazo con manopla sosteniendo las riendas
  ctx.fillStyle = '#EF4444'
  ctx.beginPath()
  ctx.roundRect(4.5, -15, 6.2, 3.3, 1.5)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.arc(10.8, -13.4, 1.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.restore()
}

const LOGIN_THEME_STORAGE_KEY = 'nexo-login-theme'

export function LoginWinterIceScene({ children }: { children: React.ReactNode }) {
  // charsInside = sobre la tarjeta de login; al hacer clic la escarcha se queda pero los personajes salen a patinar fuera
  const [winterEnabled, setWinterEnabled] = useState(true)
  const [charsInside, setCharsInside] = useState(true)
  const [isDark, setIsDark] = useState(true)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  const cardRef = useRef<HTMLDivElement | null>(null)
  const frostCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const worldCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const snowCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const charsInsideRef = useRef(true)
  const modeJustChangedRef = useRef(false)
  const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    charsInsideRef.current = charsInside
    modeJustChangedRef.current = true
  }, [charsInside])

  const clearInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current)
      inactivityTimerRef.current = null
    }
  }, [])

  const scheduleReturnToCard = useCallback(() => {
    clearInactivityTimer()
    inactivityTimerRef.current = setTimeout(() => {
      setCharsInside(true)
    }, INACTIVITY_REENABLE_MS)
  }, [clearInactivityTimer])

  // El login inicia por defecto en modo oscuro con opción a cambiar a modo claro a voluntad
  useEffect(() => {
    const hadDarkBeforeLogin = document.documentElement.classList.contains('dark')
    let savedPref: string | null = null
    try {
      savedPref = window.sessionStorage.getItem(LOGIN_THEME_STORAGE_KEY)
    } catch {
      savedPref = null
    }

    const startDark = savedPref ? savedPref === 'dark' : true
    if (startDark) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }

    const syncTheme = () => {
      const darkNow = document.documentElement.classList.contains('dark')
      setIsDark(darkNow)
      try {
        window.sessionStorage.setItem(LOGIN_THEME_STORAGE_KEY, darkNow ? 'dark' : 'light')
      } catch {
        // Ignorar si sessionStorage no está disponible
      }
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion = () => setPrefersReducedMotion(mq.matches)

    const initTimer = setTimeout(() => {
      setIsDark(startDark)
      syncMotion()
    }, 0)

    const observer = new MutationObserver(syncTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    mq.addEventListener?.('change', syncMotion)

    return () => {
      clearTimeout(initTimer)
      observer.disconnect()
      mq.removeEventListener?.('change', syncMotion)
      if (!hadDarkBeforeLogin) {
        document.documentElement.classList.remove('dark')
      }
    }
  }, [])

  // Al hacer clic en la pantalla, la escarcha se queda en el login y los personajes salen a patinar fuera; vuelven tras 5 min sin uso
  useEffect(() => {
    if (!winterEnabled) {
      clearInactivityTimer()
      return
    }

    if (charsInside) {
      clearInactivityTimer()
      const onScreenClick = (e: PointerEvent) => {
        const target = e.target as HTMLElement | null
        if (target?.closest('[data-winter-toggle="true"]')) return
        setCharsInside(false)
      }
      window.addEventListener('pointerdown', onScreenClick, true)
      return () => {
        window.removeEventListener('pointerdown', onScreenClick, true)
      }
    }

    // Patinando fuera del login: volver al centro tras 5 min sin actividad
    scheduleReturnToCard()
    const onUserActivity = () => {
      scheduleReturnToCard()
    }

    window.addEventListener('pointerdown', onUserActivity, true)
    window.addEventListener('keydown', onUserActivity, true)
    window.addEventListener('mousemove', onUserActivity, { passive: true })
    window.addEventListener('touchstart', onUserActivity, { passive: true })
    window.addEventListener('scroll', onUserActivity, { passive: true })

    return () => {
      window.removeEventListener('pointerdown', onUserActivity, true)
      window.removeEventListener('keydown', onUserActivity, true)
      window.removeEventListener('mousemove', onUserActivity)
      window.removeEventListener('touchstart', onUserActivity)
      window.removeEventListener('scroll', onUserActivity)
      clearInactivityTimer()
    }
  }, [winterEnabled, charsInside, scheduleReturnToCard, clearInactivityTimer])

  const handleToggleButton = () => {
    clearInactivityTimer()
    if (!winterEnabled) {
      setWinterEnabled(true)
      setCharsInside(true)
    } else if (!charsInside) {
      // Si estaban patinando afuera, 1 clic los regresa al instante al login
      setCharsInside(true)
    } else {
      setWinterEnabled(false)
    }
  }

  // Nieve ambiental sutil en toda la pantalla
  useEffect(() => {
    if (!winterEnabled) return
    const canvas = snowCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const count = prefersReducedMotion ? 22 : 56
    const flakes: SnowFlake[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.1 + Math.random() * 2.3,
      vy: 16 + Math.random() * 26,
      vx: -7 + Math.random() * 14,
      alpha: 0.28 + Math.random() * 0.55,
      wobble: Math.random() * Math.PI * 2,
    }))

    let rafId = 0
    let lastTime = performance.now()

    const renderSnow = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      ctx.clearRect(0, 0, width, height)
      for (const f of flakes) {
        if (!prefersReducedMotion) {
          f.wobble += dt * 1.4
          f.x += (f.vx + Math.sin(f.wobble) * 9) * dt
          f.y += f.vy * dt
          if (f.y > height + 8) {
            f.y = -8
            f.x = Math.random() * width
          }
          if (f.x > width + 8) f.x = -8
          if (f.x < -8) f.x = width + 8
        }

        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fillStyle = isDark
          ? `rgba(224, 242, 254, ${f.alpha})`
          : `rgba(14, 116, 144, ${f.alpha * 0.42})`
        ctx.fill()
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderSnow)
      }
    }

    rafId = requestAnimationFrame(renderSnow)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [winterEnabled, isDark, prefersReducedMotion])

  // Escarcha estática de la tarjeta de login
  useEffect(() => {
    if (!winterEnabled) return
    const card = cardRef.current
    const frostCanvas = frostCanvasRef.current
    if (!card || !frostCanvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const rebuild = () => {
      const w = card.clientWidth || 440
      const h = card.clientHeight || 580
      buildStaticFrostLayer(frostCanvas, w, h, dpr, isDark)
    }
    rebuild()

    const ro = new ResizeObserver(rebuild)
    ro.observe(card)
    return () => ro.disconnect()
  }, [winterEnabled, isDark])

  // Escena unificada a pantalla completa: los personajes patinan dentro del login y al hacer clic salen a patinar fuera
  useEffect(() => {
    if (!winterEnabled) return
    const worldCanvas = worldCanvasRef.current
    if (!worldCanvas) return
    const ctx = worldCanvas.getContext('2d')
    if (!ctx) return

    let vw = window.innerWidth
    let vh = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const syncViewport = () => {
      vw = window.innerWidth
      vh = window.innerHeight
      worldCanvas.width = Math.floor(vw * dpr)
      worldCanvas.height = Math.floor(vh * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    syncViewport()
    window.addEventListener('resize', syncViewport)

    const getCardRect = () => {
      const el = cardRef.current
      if (!el) {
        return {
          left: vw * 0.5 - 220,
          right: vw * 0.5 + 220,
          top: vh * 0.5 - 280,
          bottom: vh * 0.5 + 280,
          width: 440,
          height: 560,
        }
      }
      return el.getBoundingClientRect()
    }

    const pickTarget = (role: CharacterRole, insideCard: boolean): { x: number; y: number } => {
      const r = getCardRect()
      if (insideCard) {
        const padX = role === 'sled_puller' ? 68 : 34
        return {
          x: r.left + padX + Math.random() * Math.max(80, r.width - padX * 2),
          y: r.top + 38 + Math.random() * Math.max(140, r.height - 76),
        }
      }

      // Zonas seguras fuera de la tarjeta de login (izquierda, derecha, arriba o abajo)
      const zones: Array<{ minX: number; maxX: number; minY: number; maxY: number }> = []
      if (r.left > 110) {
        zones.push({ minX: 34, maxX: r.left - 30, minY: 72, maxY: vh - 34 })
      }
      if (vw - r.right > 110) {
        zones.push({ minX: r.right + 30, maxX: vw - 34, minY: 72, maxY: vh - 34 })
      }
      if (r.top > 92) {
        zones.push({ minX: 34, maxX: vw - 34, minY: 56, maxY: r.top - 16 })
      }
      if (vh - r.bottom > 70) {
        zones.push({ minX: 34, maxX: vw - 34, minY: r.bottom + 30, maxY: vh - 24 })
      }
      if (zones.length === 0) {
        zones.push({ minX: 28, maxX: vw - 28, minY: 64, maxY: vh - 24 })
      }

      const z = zones[Math.floor(Math.random() * zones.length)]!
      return {
        x: z.minX + Math.random() * Math.max(20, z.maxX - z.minX),
        y: z.minY + Math.random() * Math.max(20, z.maxY - z.minY),
      }
    }

    const r0 = getCardRect()
    const characters: WinterCharacter[] = [
      // 1. Guía tirando del trineo de madera y rojo
      {
        id: 1,
        role: 'sled_puller',
        x: r0.left + Math.max(96, r0.width * 0.25),
        y: r0.top + 158,
        vx: 46,
        vy: 6,
        targetX: r0.left + r0.width * 0.78,
        targetY: r0.top + 164,
        facing: 1,
        stridePhase: 0,
        scarfWave: 0,
        action: 'glide',
        actionTimer: 0,
        actionCooldown: 99,
        jumpHeight: 0,
        jumpDuration: 0.75,
        spinAngle: 0,
        lastTrailX: r0.left + Math.max(96, r0.width * 0.25),
        lastTrailY: r0.top + 158,
        coatColor: '#E2E8F0',
        coatShade: '#94A3B8',
        hatColor: '#1D4ED8',
        hatTrim: '#F8FAFC',
        scarfColor: '#EF4444',
        pantsColor: '#1E293B',
        skinColor: '#F4C7A1',
      },
      // 2. Patinador acróbata (piruetas + saltos en el hielo)
      {
        id: 2,
        role: 'acrobat',
        x: r0.left + Math.max(150, r0.width * 0.72),
        y: r0.top + Math.max(r0.height - 76, 420),
        vx: -48,
        vy: -10,
        targetX: r0.left + r0.width * 0.28,
        targetY: r0.top + 270,
        facing: -1,
        stridePhase: 1.4,
        scarfWave: 1.2,
        action: 'spin',
        actionTimer: 1.3,
        actionCooldown: 3.5,
        jumpHeight: 0,
        jumpDuration: 0.72,
        spinAngle: 0,
        lastTrailX: r0.left + Math.max(150, r0.width * 0.72),
        lastTrailY: r0.top + Math.max(r0.height - 76, 420),
        coatColor: '#38BDF8',
        coatShade: '#0284C7',
        hatColor: '#F8FAFC',
        hatTrim: '#38BDF8',
        scarfColor: '#FACC15',
        pantsColor: '#1E3A8A',
        skinColor: '#F4C7A1',
      },
      // 3. Patinador veloz (zancadas amplias + derrape con escarcha)
      {
        id: 3,
        role: 'speed',
        x: r0.left + Math.max(66, r0.width * 0.22),
        y: r0.top + 54,
        vx: 56,
        vy: 12,
        targetX: r0.left + r0.width * 0.82,
        targetY: r0.top + 84,
        facing: 1,
        stridePhase: 2.8,
        scarfWave: 2.5,
        action: 'glide',
        actionTimer: 0,
        actionCooldown: 4.2,
        jumpHeight: 0,
        jumpDuration: 0.65,
        spinAngle: 0,
        lastTrailX: r0.left + Math.max(66, r0.width * 0.22),
        lastTrailY: r0.top + 54,
        coatColor: '#15803D',
        coatShade: '#166534',
        hatColor: '#EA580C',
        hatTrim: '#FED7AA',
        scarfColor: '#FB923C',
        pantsColor: '#1E293B',
        skinColor: '#F1C29B',
      },
      // 4. Patinador juguetón (lanza bolas de nieve y hace figuras)
      {
        id: 4,
        role: 'playful',
        x: r0.left + Math.max(120, r0.width * 0.62),
        y: r0.top + 350,
        vx: -38,
        vy: 8,
        targetX: r0.left + r0.width * 0.2,
        targetY: r0.top + Math.max(r0.height - 96, 400),
        facing: -1,
        stridePhase: 4.1,
        scarfWave: 0.7,
        action: 'glide',
        actionTimer: 0,
        actionCooldown: 5.0,
        jumpHeight: 0,
        jumpDuration: 0.65,
        spinAngle: 0,
        lastTrailX: r0.left + Math.max(120, r0.width * 0.62),
        lastTrailY: r0.top + 350,
        coatColor: '#7C3AED',
        coatShade: '#5B21B6',
        hatColor: '#F43F5E',
        hatTrim: '#FFE4E6',
        scarfColor: '#2DD4BF',
        pantsColor: '#0F172A',
        skinColor: '#F4C7A1',
      },
      // 5. Patinador volando cometa esmeralda y dorada
      {
        id: 5,
        role: 'kite_flyer',
        x: r0.left + Math.max(70, r0.width * 0.28),
        y: r0.top + Math.max(r0.height - 130, 320),
        vx: 44,
        vy: -8,
        targetX: r0.left + r0.width * 0.76,
        targetY: r0.top + 220,
        facing: 1,
        stridePhase: 1.9,
        scarfWave: 2.1,
        action: 'glide',
        actionTimer: 0,
        actionCooldown: 99,
        jumpHeight: 0,
        jumpDuration: 0.65,
        spinAngle: 0,
        lastTrailX: r0.left + Math.max(70, r0.width * 0.28),
        lastTrailY: r0.top + Math.max(r0.height - 130, 320),
        kitePhase: 0.4,
        kiteColors: ['#F59E0B', '#10B981', '#06B6D4', '#F43F5E'],
        coatColor: '#F97316',
        coatShade: '#C2410C',
        hatColor: '#0D9488',
        hatTrim: '#CCFBF1',
        scarfColor: '#FDE047',
        pantsColor: '#1E293B',
        skinColor: '#F1C29B',
      },
      // 6. Patinador volando cometa carmesí y celeste
      {
        id: 6,
        role: 'kite_flyer',
        x: r0.left + Math.max(140, r0.width * 0.74),
        y: r0.top + 115,
        vx: -42,
        vy: 10,
        targetX: r0.left + r0.width * 0.24,
        targetY: r0.top + 245,
        facing: -1,
        stridePhase: 3.3,
        scarfWave: 1.4,
        action: 'glide',
        actionTimer: 0,
        actionCooldown: 99,
        jumpHeight: 0,
        jumpDuration: 0.65,
        spinAngle: 0,
        lastTrailX: r0.left + Math.max(140, r0.width * 0.74),
        lastTrailY: r0.top + 115,
        kitePhase: 2.2,
        kiteColors: ['#EC4899', '#38BDF8', '#A855F7', '#FACC15'],
        coatColor: '#2563EB',
        coatShade: '#1D4ED8',
        hatColor: '#EC4899',
        hatTrim: '#FCE7F3',
        scarfColor: '#F8FAFC',
        pantsColor: '#0F172A',
        skinColor: '#F4C7A1',
      },
    ]

    const puller = characters[0]!
    const sled: SledState = {
      x: puller.x - 42,
      y: puller.y + 4,
      angle: 0,
      lastX: puller.x - 42,
      lastY: puller.y + 4,
      passengerScarfWave: 0,
    }

    const santa: SantaCrewState = {
      orbitAngle: -0.7,
      x: vw * 0.5 - 120,
      y: Math.max(78, r0.top - 26),
      facing: 1,
      tilt: 0,
      gallopPhase: 0,
      sparkles: [],
    }

    const tracks: BladeTrack[] = [
      {
        x1: r0.left + 24,
        y1: r0.top + 54,
        x2: r0.left + r0.width * 0.45,
        y2: r0.top + 72,
        alpha: 0.45,
        width: 1.15,
        dualGap: 3,
      },
      {
        x1: r0.left + r0.width * 0.22,
        y1: r0.top + 162,
        x2: r0.left + r0.width * 0.78,
        y2: r0.top + 158,
        alpha: 0.42,
        width: 1.3,
        dualGap: 7,
      },
      {
        x1: r0.left + r0.width * 0.48,
        y1: r0.top + r0.height - 86,
        x2: r0.left + r0.width * 0.85,
        y2: r0.top + r0.height - 62,
        alpha: 0.44,
        width: 1.15,
        dualGap: 3,
      },
    ]
    const shavings: IceShaving[] = []
    const snowballs: Snowball[] = []

    const spawnIceSpray = (x: number, y: number, dirX: number, count = 10) => {
      for (let i = 0; i < count; i++) {
        const angle = (dirX >= 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.4
        const spd = 22 + Math.random() * 44
        shavings.push({
          x,
          y: y - 1,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 14 - Math.random() * 18,
          size: 1.4 + Math.random() * 1.8,
          alpha: 0.95,
          life: 0.45 + Math.random() * 0.35,
        })
      }
    }

    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const insideCard = charsInsideRef.current
      const cardRect = getCardRect()

      // Si cambió entre dentro/fuera del login, redirigir a todos inmediatamente
      if (modeJustChangedRef.current) {
        modeJustChangedRef.current = false
        for (const ch of characters) {
          const next = pickTarget(ch.role, insideCard)
          ch.targetX = next.x
          ch.targetY = next.y
          if (!insideCard && ch.action === 'brake') {
            ch.action = 'glide'
            ch.actionTimer = 0
          }
        }
        if (!insideCard) {
          spawnIceSpray(puller.x, puller.y, puller.facing, 10)
        }
      }

      ctx.clearRect(0, 0, vw, vh)

      // 1. Actualizar movimiento y acciones de personajes
      if (!prefersReducedMotion) {
        for (const ch of characters) {
          ch.scarfWave += dt * 7.5
          if (ch.role === 'kite_flyer') {
            ch.kitePhase = (ch.kitePhase ?? 0) + dt * 2.4
          }

          if (ch.action !== 'glide') {
            ch.actionTimer -= dt
            if (ch.action === 'spin') {
              ch.spinAngle += dt * 16.5
              if (Math.random() < 0.32) {
                shavings.push({
                  x: ch.x + (Math.random() - 0.5) * 12,
                  y: ch.y - 2,
                  vx: (Math.random() - 0.5) * 18,
                  vy: -8 - Math.random() * 14,
                  size: 1.8,
                  alpha: 0.85,
                  life: 0.4,
                })
              }
            } else if (ch.action === 'jump') {
              const p = 1 - Math.max(0, ch.actionTimer) / ch.jumpDuration
              ch.jumpHeight = Math.sin(p * Math.PI) * 18
              ch.spinAngle += dt * 9
            }

            if (ch.actionTimer <= 0) {
              if (ch.action === 'crouch') {
                ch.action = 'jump'
                ch.actionTimer = ch.jumpDuration
                ch.jumpHeight = 0
              } else {
                if (ch.action === 'jump') {
                  spawnIceSpray(ch.x, ch.y, ch.facing, 12)
                }
                ch.action = 'glide'
                ch.jumpHeight = 0
                ch.spinAngle = 0
                const next = pickTarget(ch.role, insideCard)
                ch.targetX = next.x
                ch.targetY = next.y
              }
            }
          } else {
            ch.actionCooldown -= dt
            if (ch.actionCooldown <= 0) {
              if (ch.role === 'acrobat') {
                const doJump = Math.random() > 0.45
                ch.action = doJump ? 'crouch' : 'spin'
                ch.actionTimer = doJump ? 0.24 : 1.35
                ch.actionCooldown = 4.2 + Math.random() * 3
              } else if (ch.role === 'speed') {
                ch.action = 'brake'
                ch.actionTimer = 0.55
                ch.actionCooldown = 4.5 + Math.random() * 3.5
                spawnIceSpray(ch.x, ch.y, ch.facing, 14)
              } else if (ch.role === 'playful') {
                ch.action = 'throw'
                ch.actionTimer = 0.48
                ch.actionCooldown = 5.2 + Math.random() * 4
                const other = characters[Math.floor(Math.random() * 3)]!
                snowballs.push({
                  startX: ch.x + ch.facing * 5,
                  startY: ch.y - 16,
                  endX: other.x,
                  endY: other.y - 12,
                  progress: 0,
                  duration: 0.65,
                })
              }
            }
          }

          const dx = ch.targetX - ch.x
          const dy = ch.targetY - ch.y
          const dist = Math.hypot(dx, dy)
          if (dist < 20) {
            const next = pickTarget(ch.role, insideCard)
            ch.targetX = next.x
            ch.targetY = next.y
          } else {
            const speedBoost = !insideCard ? 1.25 : 1
            const baseSpeed =
              (ch.role === 'speed'
                ? 68
                : ch.role === 'sled_puller'
                  ? 50
                  : ch.role === 'acrobat'
                    ? 56
                    : 48) * speedBoost
            const mult =
              ch.action === 'brake'
                ? 0.22
                : ch.action === 'throw'
                  ? 0.25
                  : ch.action === 'spin'
                    ? 0.45
                    : 1
            let desiredVx = (dx / dist) * baseSpeed * mult
            let desiredVy = (dy / dist) * baseSpeed * mult

            // Cuando están afuera del login, rodear suavemente la tarjeta para no tapar el formulario
            if (!insideCard) {
              const margin = 18
              const inCardX = ch.x > cardRect.left - margin && ch.x < cardRect.right + margin
              const inCardY = ch.y > cardRect.top - margin && ch.y < cardRect.bottom + margin
              if (inCardX && inCardY) {
                const dLeft = Math.abs(ch.x - (cardRect.left - margin))
                const dRight = Math.abs(cardRect.right + margin - ch.x)
                const dTop = Math.abs(ch.y - (cardRect.top - margin))
                const dBottom = Math.abs(cardRect.bottom + margin - ch.y)
                const minEdge = Math.min(dLeft, dRight, dTop, dBottom)
                if (minEdge === dLeft) desiredVx = -110
                else if (minEdge === dRight) desiredVx = 110
                else if (minEdge === dTop) desiredVy = -110
                else desiredVy = 110
              }
            }

            ch.vx += (desiredVx - ch.vx) * Math.min(1, dt * 2.8)
            ch.vy += (desiredVy - ch.vy) * Math.min(1, dt * 2.8)
          }

          ch.x += ch.vx * dt
          ch.y += ch.vy * dt
          const speedMag = Math.hypot(ch.vx, ch.vy)
          ch.stridePhase += dt * Math.max(3.5, speedMag * 0.14)
          if (Math.abs(ch.vx) > 3 && ch.action === 'glide') {
            ch.facing = ch.vx >= 0 ? 1 : -1
          }

          // Huellas de patines sobre el hielo (solo cuando toca el hielo)
          if (ch.jumpHeight < 2) {
            const moved = Math.hypot(ch.x - ch.lastTrailX, ch.y - ch.lastTrailY)
            if (moved >= 5) {
              tracks.push({
                x1: ch.lastTrailX,
                y1: ch.lastTrailY,
                x2: ch.x,
                y2: ch.y,
                alpha: 0.62,
                width: 1.1,
                dualGap: 2.8,
              })
              if (tracks.length > 320) tracks.shift()
              ch.lastTrailX = ch.x
              ch.lastTrailY = ch.y
            }
          }
        }

        // Actualizar física del trineo siguiendo al patinador #1
        sled.passengerScarfWave += dt * 8
        const followX = puller.x - puller.facing * 38
        const followY = puller.y + 4
        const sdx = followX - sled.x
        const sdy = followY - sled.y
        const sdist = Math.hypot(sdx, sdy)
        if (sdist > 2) {
          const pullRate = Math.min(1, dt * 4.5)
          sled.x += sdx * pullRate
          sled.y += sdy * pullRate
          sled.angle = Math.atan2(sdy, Math.abs(sdx) + 18) * 0.45
        }
        const sledMoved = Math.hypot(sled.x - sled.lastX, sled.y - sled.lastY)
        if (sledMoved >= 6) {
          tracks.push({
            x1: sled.lastX,
            y1: sled.lastY,
            x2: sled.x,
            y2: sled.y,
            alpha: 0.56,
            width: 1.35,
            dualGap: 6.5,
          })
          if (Math.random() < 0.35) {
            shavings.push({
              x: sled.x - puller.facing * 12,
              y: sled.y,
              vx: -puller.vx * 0.25 + (Math.random() - 0.5) * 14,
              vy: -6 - Math.random() * 10,
              size: 1.6,
              alpha: 0.72,
              life: 0.35,
            })
          }
          sled.lastX = sled.x
          sled.lastY = sled.y
        }

        // Actualizar órbita de Santa Claus y sus renos dando vuelta alrededor del escenario
        santa.orbitAngle += dt * 0.42
        santa.gallopPhase += dt * 11
        const cx = vw * 0.5
        const cy = vh * 0.48
        const rx = insideCard
          ? Math.min(vw * 0.34, Math.max(210, cardRect.width * 0.58))
          : Math.min(vw * 0.42, cardRect.width * 0.5 + 165)
        const ry = insideCard
          ? Math.min(vh * 0.34, Math.max(195, cardRect.height * 0.44))
          : Math.min(vh * 0.42, cardRect.height * 0.5 + 88)

        const targetSX = cx + Math.cos(santa.orbitAngle) * rx - 30
        const targetSY =
          cy + Math.sin(santa.orbitAngle) * ry + Math.sin(santa.orbitAngle * 2) * 22
        const sVx = targetSX - santa.x
        const sVy = targetSY - santa.y
        santa.x += sVx * Math.min(1, dt * 6)
        santa.y += sVy * Math.min(1, dt * 6)
        if (Math.abs(sVx) > 0.25) {
          santa.facing = sVx >= 0 ? 1 : -1
        }
        santa.tilt = Math.max(-0.22, Math.min(0.22, sVy * 0.03))

        if (Math.random() < 0.65) {
          santa.sparkles.push({
            x: santa.x - santa.facing * 20 + (Math.random() - 0.5) * 8,
            y: santa.y + 4 + (Math.random() - 0.5) * 6,
            vx: -santa.facing * (12 + Math.random() * 16),
            vy: 6 + Math.random() * 12,
            size: 1.2 + Math.random() * 1.9,
            life: 0.75,
            color: Math.random() > 0.45 ? '#FDE047' : '#BAE6FD',
          })
          if (santa.sparkles.length > 60) santa.sparkles.shift()
        }
        for (let i = santa.sparkles.length - 1; i >= 0; i--) {
          const sp = santa.sparkles[i]!
          sp.x += sp.vx * dt
          sp.y += sp.vy * dt
          sp.life -= dt
          if (sp.life <= 0) santa.sparkles.splice(i, 1)
        }
      }

      // 2. Dibujar estelas de cuchillas y patines del trineo
      for (let i = tracks.length - 1; i >= 0; i--) {
        const tr = tracks[i]
        if (!prefersReducedMotion) tr.alpha -= dt * 0.085
        if (tr.alpha <= 0.01) {
          tracks.splice(i, 1)
          continue
        }
        ctx.save()
        ctx.strokeStyle = isDark
          ? `rgba(224, 242, 254, ${tr.alpha})`
          : `rgba(255, 255, 255, ${Math.min(0.92, tr.alpha * 1.35)})`
        ctx.lineWidth = tr.width
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(tr.x1, tr.y1)
        ctx.lineTo(tr.x2, tr.y2)
        ctx.stroke()

        ctx.globalAlpha = 0.65
        ctx.beginPath()
        ctx.moveTo(tr.x1, tr.y1 + tr.dualGap)
        ctx.lineTo(tr.x2, tr.y2 + tr.dualGap)
        ctx.stroke()
        ctx.restore()
      }

      // 3. Ordenar por profundidad Y (para cruce realista 2.5D)
      type DrawEntity =
        | { kind: 'sled'; y: number }
        | { kind: 'char'; y: number; ch: WinterCharacter }

      const entities: DrawEntity[] = [
        { kind: 'sled' as const, y: sled.y },
        ...characters.map((ch) => ({ kind: 'char' as const, y: ch.y, ch })),
      ].sort((a, b) => a.y - b.y)

      // Reflejos en el hielo primero
      for (const ent of entities) {
        if (ent.kind === 'sled') {
          drawWoodenSledWithPassenger(ctx, sled, puller, isDark, true)
        } else {
          drawRealisticSkater(ctx, ent.ch, isDark, true)
        }
      }

      // Personajes, cometas y trineo en primer plano
      for (const ent of entities) {
        if (ent.kind === 'sled') {
          drawWoodenSledWithPassenger(ctx, sled, puller, isDark, false)
        } else {
          drawRealisticSkater(ctx, ent.ch, isDark, false)
          drawKiteAndString(ctx, ent.ch, isDark)
        }
      }

      // Santa Claus con sus 3 renos dando vueltas por el cielo invernal
      drawSantaAndReindeer(ctx, santa, isDark)

      // 4. Bolas de nieve en vuelo
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const sb = snowballs[i]
        if (!prefersReducedMotion) {
          sb.progress += dt / sb.duration
        }
        if (sb.progress >= 1) {
          spawnIceSpray(sb.endX, sb.endY, 1, 9)
          snowballs.splice(i, 1)
          continue
        }
        const t = sb.progress
        const bx = sb.startX + (sb.endX - sb.startX) * t
        const by = sb.startY + (sb.endY - sb.startY) * t - Math.sin(t * Math.PI) * 24

        ctx.save()
        ctx.fillStyle = '#FFFFFF'
        ctx.strokeStyle = isDark ? 'rgba(125,211,252,0.85)' : 'rgba(14,116,144,0.6)'
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.arc(bx, by, 2.7, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }

      // 5. Polvo de hielo / virutas de nieve al frenar o aterrizar
      for (let i = shavings.length - 1; i >= 0; i--) {
        const sh = shavings[i]
        if (!prefersReducedMotion) {
          sh.x += sh.vx * dt
          sh.y += sh.vy * dt
          sh.vy += 46 * dt
          sh.life -= dt
          sh.alpha = Math.max(0, sh.life * 1.4)
        }
        if (sh.life <= 0) {
          shavings.splice(i, 1)
          continue
        }
        ctx.save()
        ctx.fillStyle = isDark
          ? `rgba(240, 249, 255, ${sh.alpha})`
          : `rgba(255, 255, 255, ${sh.alpha})`
        ctx.beginPath()
        ctx.arc(sh.x, sh.y, sh.size, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', syncViewport)
    }
  }, [winterEnabled, isDark, prefersReducedMotion])

  return (
    <div
      data-nexo-interface="AUTH_LOGIN"
      className={`min-h-screen flex flex-col justify-center items-center p-4 pt-16 transition-colors duration-500 relative overflow-hidden ${
        winterEnabled
          ? 'bg-gradient-to-b from-[#e4f2fc] via-[#f2f9ff] to-[#d9edfc] dark:from-[#061322] dark:via-[#0b1f36] dark:to-[#071628]'
          : 'bg-slate-50 dark:bg-slate-900'
      }`}
    >
      {/* Nieve ambiental sutil */}
      <canvas
        ref={snowCanvasRef}
        aria-hidden="true"
        className={`fixed inset-0 pointer-events-none z-0 transition-opacity duration-500 ${
          winterEnabled ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Barra superior */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-3 z-40">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0D2344] dark:text-slate-100 hover:border-blue-400 shadow-xs transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#00A8B5]" />
          <Home className="w-3.5 h-3.5 text-[#00A8B5]" />
          <span>Inicio</span>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-winter-toggle="true"
            onClick={handleToggleButton}
            aria-pressed={winterEnabled}
            title={
              !winterEnabled
                ? 'Activar escena de invierno'
                : charsInside
                  ? 'Desactivar escena de invierno'
                  : 'Regresar personajes al recuadro de acceso'
            }
            className={`h-10 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              winterEnabled
                ? 'bg-sky-100/95 hover:bg-sky-200/95 border-sky-300 text-sky-900 dark:bg-sky-900/70 dark:hover:bg-sky-800/80 dark:border-sky-500/50 dark:text-sky-100'
                : 'bg-white/95 hover:bg-slate-100 border-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-600 dark:text-slate-200'
            }`}
          >
            <Snowflake className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {!winterEnabled
                ? 'Activar invierno'
                : charsInside
                  ? 'Invierno'
                  : 'Regresar al centro'}
            </span>
          </button>
          <ThemeToggle showLabel />
        </div>
      </div>

      {/* Tarjeta principal de Login (mantiene la escarcha de hielo aunque los personajes salgan fuera) */}
      <div
        ref={cardRef}
        className={`relative z-10 w-full max-w-md p-8 transition-all duration-500 overflow-hidden ${
          winterEnabled
            ? 'rounded-[28px] bg-[#eaf5ff]/92 dark:bg-[#0d2238]/92 backdrop-blur-xl border border-sky-300/85 dark:border-sky-300/45 shadow-[0_20px_55px_-12px_rgba(14,116,144,0.32),inset_0_0_28px_rgba(186,230,253,0.48)] dark:shadow-[0_20px_55px_-10px_rgba(2,132,199,0.42),inset_0_0_30px_rgba(125,211,252,0.22)]'
            : 'rounded-2xl bg-white dark:bg-slate-800 shadow-xl border border-slate-200 dark:border-slate-700'
        }`}
      >
        {/* Contenido de acceso */}
        <div className="relative z-20 space-y-6">{children}</div>

        {/* Capa helada permanente de la tarjeta (la escarcha no se quita al hacer clic) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-30 rounded-[28px] transition-opacity duration-500 ${
            winterEnabled ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="absolute inset-0 rounded-[28px] ring-1 ring-inset ring-white/75 dark:ring-sky-200/30 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(186,230,253,0.28)_100%)] dark:bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(56,189,248,0.16)_100%)]" />
          <canvas ref={frostCanvasRef} className="absolute inset-0 w-full h-full" />
        </div>
      </div>

      {/* Pista unificada en pantalla completa: patinadores, cometas, trineo y Santa con renos */}
      {winterEnabled && (
        <canvas
          ref={worldCanvasRef}
          aria-hidden="true"
          className="fixed inset-0 w-full h-full pointer-events-none z-30"
        />
      )}
    </div>
  )
}
