import os
import re
import argparse
import requests
import json
import difflib
from faster_whisper import WhisperModel
from tqdm import tqdm
from tinytag import TinyTag

class LyricAligner:
    def __init__(self, model_size="medium"):
        print(f"Loading Whisper model: {model_size} (The Universal Standard)...")
        self.model = WhisperModel(model_size, device="cpu", compute_type="int8")

    def fetch_lrclib_data(self, artist, title, local_duration_sec):
        """Standard Acquisition: Syllable First -> Line Level -> Search Fallback -> Abort."""
        print(f"Searching LRCLIB for: {title} by {artist} with Duration: {local_duration_sec:.1f}s")
        
        def clean_title(t):
            t = re.sub(r'\(.*?\)|\{.*?\}|\[.*?\]|【.*?】', '', t) # Remove bracket content
            t = re.sub(r'[^a-zA-Z0-9\u4e00-\u9fa5]', '', t).lower()
            return t

        def parse_artists(art_str):
            if not art_str: return set()
            delimiters = r'[,&]|\bx\b|\bfeat\.?\b|\bft\.?\b'
            parts = re.split(delimiters, str(art_str), flags=re.IGNORECASE)
            return set(p.strip().lower() for p in parts if p.strip())

        def score_item(item):
            if item.get('instrumental'): return -1 # Reject pure instrumental
            
            api_dur = item.get('duration')
            if not local_duration_sec or not api_dur: return -1 # Strict duration required
            
            diff = abs(api_dur - local_duration_sec)
            if diff > 3.0: return -1
            
            t1 = clean_title(title)
            t2 = clean_title(item.get('trackName', ''))
            if not t1 or not t2: return -1
            sim = difflib.SequenceMatcher(None, t1, t2).ratio()
            if sim < 0.8: return -1
            
            a1 = parse_artists(artist)
            a2 = parse_artists(item.get('artistName', ''))
            if not a1.intersection(a2): return -1
            
            score = 0
            if item.get('syllableLyrics'): score += 100
            elif item.get('syncedLyrics'): score += 50
            score += max(0, 10 - diff) * 2 # closer duration = higher score
            return score

        # Using Broad Search combining Artist + Title
        search_query = f"{artist.split('&')[0].split(',')[0].strip()} {title}" 
        url = f"https://lrclib.net/api/search?q={requests.utils.quote(search_query)}"
        try:
            r = requests.get(url, timeout=10)
            if r.status_code == 200:
                data = r.json()
                if isinstance(data, list):
                    best_item = None
                    best_score = -1
                    for item in data:
                        sc = score_item(item)
                        if sc > best_score:
                            best_score = sc
                            best_item = item
                            
                    if best_item:
                        track = best_item.get('trackName')
                        print(f">>> V2 Strict Match Found: '{track}' (Score: {best_score:.1f}, Diff: {abs(best_item['duration'] - local_duration_sec):.1f}s)")
                        if best_item.get('syllableLyrics'): return "word_level", best_item['syllableLyrics']
                        if best_item.get('syncedLyrics'): return "line_level", best_item['syncedLyrics']
            print("No fully validated match found passing all funnels.")
        except Exception as e:
            print(f"Network Warning: {e}")
        return None, None

    def parse_lrc(self, lrc_text):
        lines = []
        for line in lrc_text.split('\n'):
            match = re.match(r'\[(\d+):(\d+\.\d+)\](.*)', line)
            if match:
                m, s, text = match.groups()
                time = int(m) * 60 + float(s)
                lines.append({'time': time, 'text': text.strip()})
        return lines

    def auto_distribute_line(self, text, start, end, is_chinese):
        """Standard Gasket Logic: Proportional character distribution fallback."""
        tokens = list(text) if is_chinese else text.split()
        if not tokens: return []
        duration = end - start
        total_chars = sum(len(t) for t in tokens)
        
        words = []
        current_time = start
        for token in tokens:
            weight = len(token) / total_chars
            char_duration = max(0.1, weight * duration)
            m = int(current_time // 60)
            s = current_time % 60
            words.append(f"<{m:02d}:{s:05.2f}>{token}")
            current_time += char_duration
        return words

    def align(self, audio_path, artist, title, local_duration_sec):
        mode, lrc_data = self.fetch_lrclib_data(artist, title, local_duration_sec)
        
        # 🛡️ RULE 3: HARD ABORT (Accuracy Only)
        if not mode:
            print(f"Error: No verified lyrics found for {title}. Aborting to maintain quality.")
            return None

        # 🚀 MODE 1: PURE DOWNLOAD (WORD-LEVEL)
        if mode == "word_level":
            return lrc_data

        # 🚀 MODE 2: AI ALIGNMENT (LINE-LEVEL)
        print(f"Aligning via AI: {audio_path}...")
        segments, _ = self.model.transcribe(audio_path, word_timestamps=True)
        all_words = [{'start': w.start, 'end': w.end, 'word': w.word.strip()} 
                     for s in segments for w in s.words]

        reference_lines = self.parse_lrc(lrc_data)
        output_lrc = []
        word_idx = 0
        
        for i, line in enumerate(reference_lines):
            line_start = line['time']
            line_end = reference_lines[i+1]['time'] if i+1 < len(reference_lines) else line_start + 10
            is_chn = any('\u4e00' <= char <= '\u9fff' for char in line['text'])
            
            # Map AI words to this line
            subset = []
            while word_idx < len(all_words) and all_words[word_idx]['start'] < line_end + 0.3:
                if all_words[word_idx]['start'] >= line_start - 0.5:
                    subset.append(all_words[word_idx])
                word_idx += 1
            
            # GASKET LOGIC: Detect failure (not enough words captured)
            if len(subset) < (len(line['text']) * 0.2):
                line_words = self.auto_distribute_line(line['text'], line_start, line_end, is_chn)
            else:
                tokens = list(line['text']) if is_chn else line['text'].split()
                line_words = []
                for j, token in enumerate(tokens):
                    if j == 0:
                        t = line_start # 🚀 ANCHOR RULE: Word 1 forced to Human tag
                    else:
                        s_idx = int((j / len(tokens)) * len(subset))
                        t = subset[s_idx]['start'] if s_idx < len(subset) else line_start + (j * 0.15)
                        t = max(line_start + (j * 0.08), min(t, line_end - 0.05))
                    
                    m, s = int(t // 60), t % 60
                    line_words.append(f"<{m:02d}:{s:05.2f}>{token}")

            lrc_tag = f"[{int(line_start // 60):02d}:{ (line_start % 60):05.2f}] "
            connector = "" if is_chn else " "
            output_lrc.append(f"{lrc_tag}{connector.join(line_words)}")

        return "\n".join(output_lrc)

def main():
    parser = argparse.ArgumentParser(description="AI Universal Aligner CLI (v2.1 Standard)")
    parser.add_argument("-i", "--input", help="Audio file or folder")
    parser.add_argument("-m", "--model", help="Model size", default="medium")
    parser.add_argument("-o", "--output", help="Output dir", default="../public/lyrics")
    args = parser.parse_args()
    
    if not args.input:
        parser.print_help(); return

    aligner = LyricAligner(model_size=args.model)
    files = [os.path.join(args.input, f) for f in os.listdir(args.input) 
             if f.endswith(('.mp3','.wav','.flac'))] if os.path.isdir(args.input) else [args.input]

    for audio_path in files:
        base = os.path.basename(audio_path)
        
        # 🛡️ RULE: Fallback Name-Artist Parsing
        title_fallback, artist_fallback = "", ""
        match = re.match(r'(.+)-(.+)\.(mp3|wav|flac)', base)
        if match:
            title_fallback, artist_fallback, _ = match.groups()
            title_fallback, artist_fallback = title_fallback.strip(), artist_fallback.strip()

        # 1. Metadata First via TinyTag
        try:
            tag = TinyTag.get(audio_path)
            title = tag.title.strip() if tag.title else title_fallback
            artist = tag.artist.strip() if tag.artist else artist_fallback
            duration = tag.duration
        except Exception as e:
            print(f"TinyTag failed for {base}: {e}")
            title, artist, duration = title_fallback, artist_fallback, None

        if not title or not artist or not duration:
            print(f"Warning: File {base} lacks title/artist/duration metadata. Ignored.")
            continue
            
        print(f"\nProcessing: {title} by {artist} (Duration: {duration:.1f}s)")
        
        enhanced_lrc = aligner.align(audio_path, artist, title, duration)
        if enhanced_lrc:
            # 🛡️ RULE: Zero Config Naming Standard (Match Audio Basename)
            base_name_no_ext = os.path.splitext(base)[0]
            out_path = os.path.join(args.output, f"{base_name_no_ext}_enhanced.lrc")
            with open(out_path, "w", encoding="utf-8") as f:
                f.write(enhanced_lrc)
            print(f"Success: {out_path}")

if __name__ == "__main__":
    main()
