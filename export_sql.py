"""Export only aggregate evaluation metrics, never case data."""
import json
from pathlib import Path
data=json.loads(Path('web/model.js').read_text().split('=',1)[1].strip().rstrip(';'))
print("""CREATE TABLE IF NOT EXISTS evaluations (
 run_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 cohort VARCHAR(48), n INT, events INT, model VARCHAR(32),
 auroc DOUBLE, average_precision DOUBLE, brier DOUBLE
);""")
for model,(auc,ap,brier) in data['metrics'].items():
    assert model.isalpha()
    print(f"INSERT INTO evaluations (cohort,n,events,model,auroc,average_precision,brier) VALUES ('UCI519-90d-5fold-42',{int(data['n'])},{int(data['events'])},'{model}',{float(auc)},{float(ap)},{float(brier)});")
