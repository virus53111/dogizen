DO $$
DECLARE
  buyer uuid;
  worker uuid;
  other_worker uuid;
  task uuid;
  report_id uuid;
BEGIN
  BEGIN
    INSERT INTO mx.accounts(email,password_hash,display_name)
      VALUES('buyer.test@example.invalid','test-placeholder','Test buyer') RETURNING id INTO buyer;
    INSERT INTO mx.accounts(email,password_hash,display_name)
      VALUES('worker.test@example.invalid','test-placeholder','Test worker') RETURNING id INTO worker;
    INSERT INTO mx.accounts(email,password_hash,display_name)
      VALUES('other.test@example.invalid','test-placeholder','Other worker') RETURNING id INTO other_worker;
    INSERT INTO mx.transfers(id,debit,credit,amount)
      VALUES('test:' || buyer,'test-source','buyer:' || buyer,10000);
    task := mx.publish(buyer,'ux','UX test','Check the menu',7000);
    IF mx.balance('buyer:' || buyer) <> 0 THEN RAISE EXCEPTION 'Reserve incorrect'; END IF;
    BEGIN
      PERFORM mx.claim(task,buyer);
      RAISE EXCEPTION 'Allowed self-assignment';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Campaign unavailable' THEN RAISE; END IF;
    END;
    PERFORM mx.claim(task,worker);
    BEGIN
      PERFORM mx.claim(task,other_worker);
      RAISE EXCEPTION 'Allowed double assignment';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Slot unavailable' THEN RAISE; END IF;
    END;
    PERFORM mx.submit(task,worker,'Side menu works');
    SELECT id INTO report_id FROM mx.reports WHERE campaign_id=task AND worker_id=worker;
    BEGIN
      PERFORM mx.review(task,other_worker,report_id,'approved',NULL);
      RAISE EXCEPTION 'Allowed review by non-owner';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Campaign unavailable' THEN RAISE; END IF;
    END;
    PERFORM mx.review(task,buyer,report_id,'revision','Check mobile menu');
    PERFORM mx.submit(task,worker,'Mobile menu works');
    PERFORM mx.review(task,buyer,report_id,'approved',NULL);
    IF mx.balance('worker:' || worker) <> 7000 OR mx.balance('campaign:' || task) <> 0 THEN
      RAISE EXCEPTION 'Settlement incorrect';
    END IF;
    IF NOT EXISTS(SELECT 1 FROM mx.transfers WHERE id='fee:' || task AND amount=3000) THEN
      RAISE EXCEPTION 'Fee incorrect';
    END IF;
    BEGIN
      PERFORM mx.review(task,buyer,report_id,'approved',NULL);
      RAISE EXCEPTION 'Allowed duplicate approval';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Campaign unavailable' THEN RAISE; END IF;
    END;
    RAISE SQLSTATE 'MX001' USING MESSAGE = 'Rollback test fixtures';
  EXCEPTION WHEN SQLSTATE 'MX001' THEN
    RAISE NOTICE 'Shared campaign, permissions, revision and settlement passed';
  END;
END
$$;
