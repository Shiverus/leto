extends RefCounted
## Вход в переулок. Координата зоны определяется положением узла gate.
## Это событие не зависит от флага arch в старых сохранениях.
const BACKSTEP = 42.0
const DURATION = 0.62
var game
var opening
var elapsed := 0.0
var retreating := false
var wait_for_release := false
var start_y := 0.0

func _init(session):
	game = session
	for prop in game.props:
		if prop.kind=="gate":
			opening = prop
			break

func input_axis(axis: Vector2) -> Vector2:
	if wait_for_release:
		if not Input.is_action_pressed("up"):
			wait_for_release = false
		else:
			axis.y = maxf(axis.y,0.0)
	return axis

func approach(axis: Vector2, previous: Vector2):
	if not opening or game.mode!="play" or axis==Vector2.ZERO or game.roof.current:
		return
	var p = game.player.position - opening.position
	var radius = opening.footprint.x*0.5
	if absf(p.x)>radius or p.y<0 or p.y>32:
		return
	var from_side = absf(previous.x-opening.position.x)>radius
	if axis.y<0 or (from_side and p.y<22):
		begin(opening)

func begin(door):
	if retreating or game.mode!="play":
		return
	elapsed = 0
	retreating = true
	wait_for_release = Input.is_action_pressed("up")
	start_y = game.player.position.y
	game.player.facing = "u"
	game.say("Ваня",door.examine())

func tick(dt: float):
	elapsed = minf(elapsed+dt,DURATION)
	var body = game.player
	# После короткой заминки Ваня пятится, продолжая смотреть на ребят.
	var u = smoothstep(0.12,DURATION,elapsed)
	var amount = maxf(0,start_y+BACKSTEP*u-body.position.y)
	var before = body.position
	if amount>0:
		body.move_and_collide(Vector2(0,amount))
	var delta_y = body.position.y-before.y
	body.steps += delta_y
	body.moving = delta_y>0.01
	if elapsed>=DURATION:
		retreating = false
		body.moving = false
		body.velocity = Vector2.ZERO
		game.dirty = true
