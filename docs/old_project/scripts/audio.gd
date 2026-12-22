extends Node
# Короткие звуки синтезируются один раз и повторно используются.
const MELODY = [76,0,79,0,81,79,76,74,72,0,0,67,69,0,72,74,76,0,79,0,83,81,79,76,74,0,0,0,0,0,69,71,72,0,76,79,81,0,84,0,83,79,76,0,74,0,76,0,72,69,67,64,67,0,69,71,72,0,0,0,0,0,0,0]
const TONES = {
	"ok":[696,0.08,696],"open":[523,0.16,784],"door":[155,0.23,70],"cut":[396,0.17,72],
	"ride":[355,0.24,782],"step":[119,0.046,60],"tv":[134,0.24,1046],"swing":[360,0.11,98],
	"magic":[490,0.28,1290],"bump":[179,0.19,79],"bird":[2040,0.15,2960]
}
var cache := {}
var beat := 0
var next := 0.0
var bird := 2.0

func tone(freq: float, length: float, end: float, volume := -20.0):
	if DisplayServer.get_name()=="headless":
		return
	var id = str([freq,length,end])
	if not cache.has(id):
		var audio = AudioStreamWAV.new()
		audio.mix_rate = 22050
		audio.format = AudioStreamWAV.FORMAT_16_BITS
		var n = roundi(length*audio.mix_rate)
		var bytes = PackedByteArray()
		bytes.resize(2*n)
		for j in n:
			var t = float(j)/audio.mix_rate
			var phase = TAU*t*(freq+(end-freq)*t/length/2.0)
			var gain = minf(t*180,1.0)*exp(-5*t/length)
			bytes.encode_s16(2*j,roundi((sin(phase)+0.16*sin(phase*3))*gain*25000))
		audio.data = bytes
		cache[id] = audio
	var voice = AudioStreamPlayer.new()
	add_child(voice)
	voice.stream = cache[id]
	voice.volume_db = volume
	voice.finished.connect(voice.queue_free)
	voice.play()

func play_fx(id: String):
	if id=="found":
		for f in [523,659,784,1046]:
			tone(f,0.32,f,-26)
			await get_tree().create_timer(0.085).timeout
	elif TONES.has(id):
		var a = TONES[id]
		tone(a[0],a[1],a[2],-31 if id in ["step","bird"] else -21)

func tick(dt,s):
	bird -= dt
	next -= dt
	if bird<0 and s.map=="yard" and s.sound:
		bird = randf_range(4,12)
		play_fx("bird")
	if next<0 and s.music:
		next = 0.225
		if MELODY[beat]:
			var f = 440*pow(2,(MELODY[beat]-69)/12.0)
			tone(f,0.45,f,-25)
		if beat%2==0:
			var note = [48,45,52,43,41,40,41,48][beat>>3]+[0,7,12,7][(beat%8)>>1]
			var f = 440*pow(2,(note-69)/12.0)
			tone(f,0.4,f,-26)
		beat = (beat+1)%64
