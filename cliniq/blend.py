"""Picklable average of fitted probabilistic classifiers."""
import numpy as np


class Blend:
    def __init__(self, members, name):
        self.members = members
        self.name = name

    def predict_proba(self, X):
        p = np.mean([m.predict_proba(X)[:, 1] for m in self.members], axis=0)
        return np.column_stack([1 - p, p])
