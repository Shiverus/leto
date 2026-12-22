@tool
extends "res://scripts/prop.gd"

## Пауза останавливает смену кадров. В инспекторе можно выключить анимацию.
@export var play_animation := true
const LEFT_FRAME := preload("res://yard_props/props/globe_kids1.png")
const RIGHT_FRAME := preload("res://yard_props/props/globe_kids2.png")

func animate(t: float, rider: bool, p: Vector2):
	super.animate(t, rider, p)
	if cleared:
		return
	var beat := fmod(t + position.x * 0.03, 3.8)
	if play_animation and beat < 0.19:
		texture = LEFT_FRAME
	elif play_animation and beat > 2.2 and beat < 2.55:
		texture = RIGHT_FRAME
	else:
		texture = first_texture
