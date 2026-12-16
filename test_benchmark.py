"""Regressions for the medical multiple-choice grader."""
import unittest

from benchmark import score_choice


class ChoiceScoringTests(unittest.TestCase):
    def test_accept_explicit_letter_before_explanation(self):
        for answer,expected in [
            ("Answer: B\n\n**Explanation:**\nThe patient presents with",1),
            ("Answer: D\r\nReason",3),
            ("The correct answer is **B**.",1),
            ("A. Check pulse",0),
        ]:
            with self.subTest(answer=answer):
                self.assertEqual(score_choice(answer,True),expected)

    def test_leave_ambiguous_text_invalid(self):
        for answer in ("B then switch to C","A CT scan","The clinical presentation suggests C"):
            with self.subTest(answer=answer):
                self.assertEqual(score_choice(answer,True),-1)

    def test_exact_mode_does_not_parse_explanation(self):
        self.assertEqual(score_choice("B",False),1)
        self.assertEqual(score_choice("Answer: B",False),-1)


if __name__=="__main__":
    unittest.main()
