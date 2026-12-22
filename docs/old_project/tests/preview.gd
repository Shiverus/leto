extends SceneTree
func _init():
	call_deferred("run")

func run():
	var errors = 0
	for id in ["dream","flat","floor1","floor2","floor3","floor4","floor5","yard"]:
		var scene = load("res://scenes/maps/"+id+".tscn").instantiate()
		root.add_child(scene)
		current_scene = scene
		for n in 5:
			await process_frame
		var game = current_scene
		if not game or game.preview!=id or game.state.map!=id or game.stored or game.hero.data.active!=(id=="dream"):
			printerr("FAIL preview ",id)
			errors += 1
		else:
			print("PASS preview ",id)
		game.queue_free()
		await process_frame
	quit(1 if errors else 0)
