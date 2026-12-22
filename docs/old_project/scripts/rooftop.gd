extends RefCounted
## У погреба локальное начало координат на передней стене.
## Коллизия основания сохраняется для предметов и мяча.
const FOOT = -105.0
const RISE = 62.0
const TOP = -15.0
const FAR_EDGE = -51.0
const NEAR_EDGE = -10.0
const RIGHT_EDGE = 82.0

var game
var cellars := []
var current

func _init(session):
	game = session
	for obj in game.props:
		if obj.kind == "cellar" and obj.blocker:
			cellars.append(obj)

func restore(pos: Vector2, saved_key: String) -> bool:
	for obj in cellars:
		var p = pos - obj.position
		if game.key(obj)==saved_key and p.x>=FOOT and p.x<=RIGHT_EDGE and p.y>=FAR_EDGE and p.y<=NEAR_EDGE:
			enter(obj)
			game.player.position = pos
			after_walk()
			return true
	return false

func enter(obj):
	current = obj
	game.player.add_collision_exception_with(obj.blocker)
	game.player.z_index = 1
	obj.self_modulate.a = 1.0

func leave():
	game.player.remove_collision_exception_with(current.blocker)
	game.player.roof_height = 0.0
	game.player.z_index = 0
	current = null

func before_walk(axis: Vector2):
	if current or axis.x <= 0.0:
		return
	for obj in cellars:
		var p = game.player.position - obj.position
		if p.x>=FOOT-3 and p.x<=FOOT+0.1 and p.y>=FAR_EDGE and p.y<=NEAR_EDGE:
			enter(obj)
			return

func after_walk():
	if not current:
		return
	var player = game.player
	var p = player.position - current.position
	if p.x<FOOT:
		leave()
		return
	p.y = clampf(p.y,FAR_EDGE,NEAR_EDGE)
	p.x = minf(p.x,RIGHT_EDGE)
	# Вентиляционная труба у дальнего края.
	if p.x>0 and p.x<25:
		p.y = maxf(-40,p.y)
	player.position = current.position + p
	player.roof_height = roundf(RISE*clampf((p.x+100.0)/(TOP+100.0),0.0,1.0))
