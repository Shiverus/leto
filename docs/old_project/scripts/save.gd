extends RefCounted

const PATH = "user://summer.json"
const DIRS = ["u","l","r","d"]

static func fresh() -> Dictionary:
	return {
		"version":3,"map":"yard","pos":[],"dir":"d","bag":{"key":1,"chalk":1,"apple":1},
		"stats":{"energy":6,"luck":1,"agility":2},"coins":3,"flags":{},"quests":{},
		"cleared":{},"switched":{},"balls":{},"drawings":[],"meters":0.0,
		"sound":true,"music":false,"fatigue":0.0,"hero":{},"defeated":{}
	}

static func read(path: String = PATH) -> Dictionary:
	for file in [path,path+".bak"]:
		if not FileAccess.file_exists(file):
			continue
		var s = JSON.parse_string(FileAccess.get_file_as_string(file))
		if not s is Dictionary or s.get("version") != 3 or not s.get("dir") in DIRS:
			continue
		if not s.get("bag") is Dictionary or not s.get("stats") is Dictionary or not s.get("pos") is Array:
			continue
		if s.pos.size() != 2 or not s.stats.has_all(["energy","luck","agility"]):
			continue
		var defaults = fresh()
		defaults.merge(s,true)
		return defaults
	return fresh()

static func write(s: Dictionary, path: String = PATH) -> bool:
	var f = FileAccess.open(path+".tmp",FileAccess.WRITE)
	if not f:
		return false
	f.store_string(JSON.stringify(s,"\t",false))
	f.flush()
	var ok = f.get_error() == OK
	f.close()
	if not ok:
		return false
	var absolute = ProjectSettings.globalize_path(path)
	if FileAccess.file_exists(path):
		if FileAccess.file_exists(path+".bak"):
			DirAccess.remove_absolute(absolute+".bak")
		if DirAccess.rename_absolute(absolute,absolute+".bak") != OK:
			return false
	return DirAccess.rename_absolute(absolute+".tmp",absolute) == OK
