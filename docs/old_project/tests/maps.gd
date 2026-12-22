extends SceneTree
# Геометрическая проверка по исходным сценам после перемещения объектов.
# Карта проходимости с шагом 6 px и точные области ног игрока.
const GAME = preload("res://scenes/main.tscn")
const STEP = 6
var errors = 0

func _init():
	call_deferred("test_maps")

func test_maps():
	var total = 0
	var game = GAME.instantiate()
	game.preview = "yard"
	root.add_child(game)
	for id in ["yard","flat","floor1","floor2","floor3","floor4","floor5"]:
		game.load_map(id)
		var start = game.player.position
		var dim = game.location.get_node("Ground").texture.get_size()
		var blocked = {}
		var rectangles = game.obstacles.duplicate()
		for o in game.props:
			if not o.walkable:
				rectangles.append(o.bounds())
			if o.target_map!="":
				var scene = load("res://scenes/maps/"+o.target_map+".tscn").instantiate()
				if not scene.has_node("Spawns/"+o.target_spawn):
					printerr("Unknown arrival point ",o.target_map," / ",o.target_spawn)
					errors += 1
				scene.free()
		for rect in rectangles:
			var expanded = rect.grow_individual(5,1,5,4)
			var a = Vector2i(((expanded.position-start)/STEP).floor())
			var b = Vector2i(((expanded.end-start)/STEP).ceil())
			for x in range(a.x+1,b.x):
				for y in range(a.y+1,b.y):
					blocked[Vector2i(x,y)] = true
		var seen = {Vector2i.ZERO:true}
		var queue = [Vector2i.ZERO]
		while queue.size()>0:
			var p = queue.pop_back()
			for d in [Vector2i.RIGHT,Vector2i.LEFT,Vector2i.UP,Vector2i.DOWN]:
				var v = p+d
				if not seen.has(v) and not blocked.has(v) and Rect2(Vector2.ZERO,dim).has_point(start+Vector2(v)*STEP):
					seen[v] = true
					queue.push_back(v)
		var count = 0
		for ob in game.props:
			var hit = false
			var bounds = ob.bounds()
			var middle = Vector2i(((bounds.get_center()-start)/STEP).round())
			for rad in range(0,20):
				for j in range(-rad,rad+1):
					for delta in [Vector2i(j,-rad),Vector2i(j,rad),Vector2i(-rad,j),Vector2i(rad,j)]:
						var v = middle+delta
						if not seen.has(v):
							continue
						var abs_pos = start+Vector2(v)*STEP
						var diff = abs_pos-Vector2(0,2)
						if diff.distance_to(diff.clamp(bounds.position,bounds.end))>22:
							continue
						game.player.position = abs_pos
						for face in ["d","u","l","r"]:
							game.player.facing = face
							if game.actions.closest()==ob:
								hit = true
								break
						if hit: break
					if hit: break
				if hit: break
			if hit:
				count += 1
			else:
				errors += 1
				printerr("Unreachable ",id,"/",ob.name)
		total += count
		print(id,"  ",count," / ",game.props.size()," reachable")
	print("Total: ",total,"  errors: ",errors)
	game.queue_free()
	await process_frame
	quit(1 if errors>0 else 0)
