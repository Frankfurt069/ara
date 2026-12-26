"""Small mesh helpers shared by the steps."""
import numpy as np
def split(T, chart):
    """Own vertices per chart. Returns source vertex per new vertex and triangles."""
    k = np.stack([np.repeat(chart, 3), T.ravel()], 1); u, inv = np.unique(k, axis=0, return_inverse=True); return u[:, 1], inv.reshape(-1, 3)
def components(T, n):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]]); return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]
def area3(P, T): return np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2
def area2(u, T): d, e = u[T[:, 1]] - u[T[:, 0]], u[T[:, 2]] - u[T[:, 0]]; return (d[:, 0] * e[:, 1] - d[:, 1] * e[:, 0]) / 2
